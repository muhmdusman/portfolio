import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { clamp, damp } from "../core/math";
import { MAX_DROP, type NavWorld, STEP } from "./Nav";

/**
 * First-person body: walks on the nav surfaces, slides along colliders and
 * climbs stairs. The camera eye eases to the new height after each step,
 * so stairs feel smooth instead of jittery.
 */

export const EYE_HEIGHT = 1.62;
const RADIUS = 0.26;
const WALK = 2.0;
const RUN = 3.9;
const MAX_PITCH = 1.45;

export interface PlayerPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch?: number;
}

export class Player {
  /** Feet position. */
  readonly pos = new Vector3();
  yaw = 0;
  pitch = 0;
  private vx = 0;
  private vz = 0;
  private eyeY = EYE_HEIGHT;
  private bobPhase = 0;
  private bobAmount = 0;
  private readonly next = new Vector3();
  /** Horizontal speed this frame, m/s. */
  speed = 0;

  constructor(
    private readonly nav: NavWorld,
    private readonly reducedMotion: boolean,
  ) {}

  place(p: PlayerPose) {
    this.pos.set(p.x, p.y, p.z);
    this.yaw = p.yaw;
    this.pitch = p.pitch ?? 0;
    this.vx = 0;
    this.vz = 0;
    this.eyeY = p.y + EYE_HEIGHT;
    const g = this.nav.groundAt(p.x, p.z, p.y + STEP);
    if (g !== null) {
      this.pos.y = g;
      this.eyeY = g + EYE_HEIGHT;
    }
  }

  look(dYaw: number, dPitch: number) {
    this.yaw = MathUtils.euclideanModulo(this.yaw + dYaw + Math.PI, Math.PI * 2) - Math.PI;
    this.pitch = clamp(this.pitch + dPitch, -MAX_PITCH, MAX_PITCH);
  }

  update(dt: number, wish: { x: number; y: number; run: boolean }) {
    // camera-relative wish -> world velocity
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // forward is -z rotated by yaw, right is +x rotated by yaw
    const fx = -sin;
    const fz = -cos;
    const rx = cos;
    const rz = -sin;
    const max = wish.run ? RUN : WALK;
    const tx = (fx * wish.y + rx * wish.x) * max;
    const tz = (fz * wish.y + rz * wish.x) * max;
    const accel = Math.hypot(tx, tz) > 0.01 ? 9 : 11;
    this.vx = damp(this.vx, tx, accel, dt);
    this.vz = damp(this.vz, tz, accel, dt);
    if (Math.abs(this.vx) < 1e-3) this.vx = 0;
    if (Math.abs(this.vz) < 1e-3) this.vz = 0;

    // sub-steps keep fast moves from tunnelling through thin walls
    const dist = Math.hypot(this.vx, this.vz) * dt;
    const steps = Math.max(1, Math.ceil(dist / 0.08));
    const startX = this.pos.x;
    const startZ = this.pos.z;
    for (let i = 0; i < steps; i++) {
      this.stepTo(this.pos.x + (this.vx * dt) / steps, this.pos.z + (this.vz * dt) / steps);
    }
    // actual speed (sliding along walls is slower than the wish)
    this.speed = dt > 0 ? Math.hypot(this.pos.x - startX, this.pos.z - startZ) / dt : 0;

    // eye height eases after steps; a gentle bob while walking
    const eyeGoal = this.pos.y + EYE_HEIGHT;
    this.eyeY = Math.abs(eyeGoal - this.eyeY) > 1.2 ? eyeGoal : damp(this.eyeY, eyeGoal, 12, dt);
    const moving = clamp(this.speed / WALK);
    this.bobAmount = damp(this.bobAmount, this.reducedMotion ? 0 : moving, 6, dt);
    this.bobPhase += dt * (1.6 + this.speed * 0.95);
  }

  private stepTo(x: number, z: number) {
    const feet = this.pos.y;
    const n = this.next.set(x, 0, z);
    this.nav.resolve(n, RADIUS, feet);
    if (this.tryMove(n.x, n.z, feet)) return;
    // slide along one axis when the combined move would leave the floor
    if (this.tryMove(n.x, this.pos.z, feet)) return;
    this.tryMove(this.pos.x, n.z, feet);
  }

  private tryMove(x: number, z: number, feet: number) {
    const g = this.nav.groundAt(x, z, feet + STEP);
    if (g === null || g < feet - MAX_DROP) return false;
    // the new spot must not overlap anything at the new height either
    if (Math.abs(g - feet) > 0.02 && this.nav.blocked(x, z, RADIUS * 0.96, g)) return false;
    this.pos.set(x, g, z);
    return true;
  }

  applyCamera(camera: PerspectiveCamera) {
    const bob = this.bobAmount;
    const s = Math.sin(this.bobPhase * Math.PI * 2);
    const c = Math.cos(this.bobPhase * Math.PI);
    const sideX = Math.cos(this.yaw);
    const sideZ = -Math.sin(this.yaw);
    camera.position.set(this.pos.x + sideX * c * 0.012 * bob, this.eyeY + Math.abs(s) * 0.028 * bob - 0.014 * bob, this.pos.z + sideZ * c * 0.012 * bob);
    camera.rotation.set(this.pitch, this.yaw, c * 0.0035 * bob, "YXZ");
  }

  get eye() {
    return this.eyeY;
  }
}
