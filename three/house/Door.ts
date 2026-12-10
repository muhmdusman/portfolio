import { Box3, Group, type Object3D, Vector3 } from "three";
import type { DynamicCollider, NavWorld } from "../explore/Nav";

/**
 * A hinged leaf (room doors, the fridge, wardrobe doors). The leaf is built
 * in the pivot's local space: it runs from the hinge along +x to its free
 * edge at x = width, is `thickness` deep along z, and starts at y = 0.
 *
 * Doors open away from whoever opens them, unless `swing` pins a side, and
 * move on a slightly underdamped spring so they settle like a real leaf.
 */

export interface DoorOptions {
  name: string;
  /** Hinge axis position on the floor plan, and the floor height. */
  hinge: { x: number; y: number; z: number };
  /** Unit vector on the plan from the hinge to the free edge when closed. */
  dir: { x: number; z: number };
  width: number;
  height: number;
  thickness: number;
  /** Radians when fully open. */
  maxAngle?: number;
  /** +1 / -1 pins the opening direction (in pivot rotation sign); 0 opens away from the visitor. */
  swing?: 1 | -1 | 0;
  /** A lever that dips while the latch releases. Rotates about its local z. */
  handles?: Object3D[];
  /** The leaf blocks the visitor (room doors yes, the fridge no). */
  collides?: boolean;
  /** Shown instead of opening. */
  locked?: string;
  label?: { open: string; close: string };
}

export class Door {
  readonly pivot = new Group();
  readonly leaf = new Group();
  readonly box = new Box3();
  readonly opts: Required<Omit<DoorOptions, "handles" | "locked" | "label">> & Pick<DoorOptions, "handles" | "locked" | "label">;
  private readonly baseRot: number;
  private angle = 0;
  private velocity = 0;
  private target = 0;
  private handleT = 1;
  private collider: DynamicCollider | null = null;
  /** Called while the leaf moves (shadows need refreshing). */
  moving = false;

  constructor(options: DoorOptions) {
    this.opts = {
      maxAngle: 1.62,
      swing: 0,
      collides: true,
      ...options,
    } as Door["opts"];
    const { hinge, dir } = this.opts;
    this.pivot.name = options.name;
    this.pivot.position.set(hinge.x, hinge.y, hinge.z);
    // local +x -> world `dir`: rotating +x by `a` about y gives (cos a, -sin a)
    this.baseRot = Math.atan2(-dir.z, dir.x);
    this.pivot.rotation.y = this.baseRot;
    this.pivot.add(this.leaf);
    this.leaf.userData.dynamic = true;
    this.updateBounds();
  }

  get isOpen() {
    return this.target !== 0;
  }

  get openness() {
    return Math.abs(this.angle) / this.opts.maxAngle;
  }

  attach(nav: NavWorld) {
    if (!this.opts.collides) return;
    this.collider = nav.addDynamic({ cx: 0, cz: 0, hx: 0, hz: 0, angle: 0, y0: this.opts.hinge.y, y1: this.opts.hinge.y + this.opts.height, enabled: true });
    this.updateBounds();
  }

  label() {
    if (this.opts.locked) return this.opts.label?.open ?? "Open the door";
    const l = this.opts.label ?? { open: "Open the door", close: "Close the door" };
    return this.isOpen ? l.close : l.open;
  }

  /** Opens away from (x, z), or closes. Returns a message for locked doors. */
  toggle(from?: { x: number; z: number }): string | null {
    if (this.opts.locked) {
      this.handleT = 0;
      return this.opts.locked;
    }
    if (this.isOpen) this.close();
    else this.open(from);
    return null;
  }

  open(from?: { x: number; z: number }) {
    let sign: number = this.opts.swing;
    if (sign === 0) {
      // the free edge moves along t = (dir.z, -dir.x) when the pivot angle grows
      const { hinge, dir } = this.opts;
      const side = from ? (from.x - hinge.x) * dir.z - (from.z - hinge.z) * dir.x : 1;
      sign = side > 0 ? -1 : 1;
    }
    this.target = sign * this.opts.maxAngle;
    this.handleT = 0;
  }

  close() {
    this.target = 0;
  }

  /** Jump to closed (used when leaving the house). */
  reset() {
    this.target = 0;
    this.angle = 0;
    this.velocity = 0;
    this.handleT = 1;
    this.apply();
  }

  update(dt: number, reducedMotion: boolean) {
    const wasMoving = this.moving;
    // the latch releases first, then the leaf swings
    if (this.handleT < 1) {
      this.handleT = Math.min(1, this.handleT + dt / 0.45);
      const k = Math.sin(this.handleT * Math.PI);
      // `dip` is the lever's rotation at the bottom of its travel (its sign depends on which way it points)
      for (const h of this.opts.handles ?? []) h.rotation.z = ((h.userData.dip as number | undefined) ?? 0.55) * k;
    }
    const latched = this.handleT < 0.3 && this.target !== 0 && Math.abs(this.angle) < 0.01;
    if (reducedMotion) {
      this.angle = this.target;
      this.velocity = 0;
    } else if (!latched) {
      // slightly underdamped: a small, quick settle at the end of the swing
      const k = 26;
      const c = 2 * Math.sqrt(k) * 0.78;
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const a = k * (this.target - this.angle) - c * this.velocity;
        this.velocity += a * h;
        this.angle += this.velocity * h;
      }
      // the leaf stops against the frame instead of passing through it
      if (this.target === 0 && Math.sign(this.angle) !== Math.sign(this.angle - this.velocity * dt) && Math.abs(this.angle) < 0.05) {
        this.angle = 0;
        this.velocity = 0;
      }
      if (Math.abs(this.target - this.angle) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
        this.angle = this.target;
        this.velocity = 0;
      }
    }
    this.moving = this.angle !== this.target || this.velocity !== 0;
    if (this.moving || wasMoving) this.apply();
    return this.moving || wasMoving;
  }

  private apply() {
    this.pivot.rotation.y = this.baseRot + this.angle;
    this.updateBounds();
  }

  private updateBounds() {
    const { hinge, width, thickness, height } = this.opts;
    const a = this.baseRot + this.angle;
    const ux = Math.cos(a);
    const uz = -Math.sin(a);
    const cx = hinge.x + (ux * width) / 2;
    const cz = hinge.z + (uz * width) / 2;
    if (this.collider) {
      this.collider.cx = cx;
      this.collider.cz = cz;
      this.collider.hx = width / 2;
      this.collider.hz = thickness / 2 + 0.01;
      this.collider.angle = a;
    }
    const ex = Math.abs(ux) * width * 0.5 + Math.abs(uz) * thickness;
    const ez = Math.abs(uz) * width * 0.5 + Math.abs(ux) * thickness;
    this.box.min.set(cx - ex - 0.02, hinge.y, cz - ez - 0.02);
    this.box.max.set(cx + ex + 0.02, hinge.y + height, cz + ez + 0.02);
  }

  /** Centre of the leaf in world space (for distance checks). */
  center(out = new Vector3()) {
    return this.box.getCenter(out);
  }
}
