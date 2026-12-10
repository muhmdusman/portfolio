import { MathUtils, type PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import type { PlaceId } from "@/lib/house";
import type { PortfolioStore } from "@/lib/store";
import type { Interactable, Zone } from "../house/types";
import { Controls } from "./Controls";
import type { NavWorld } from "./Nav";
import { EYE_HEIGHT, Player, type PlayerPose } from "./Player";

/**
 * First-person exploration: owns the player and the input, aims at
 * interactables through the crosshair, tracks which room the visitor is in
 * and mirrors all of that into the store for the HUD.
 */

/** How far the visitor can reach, from the eye, in metres. */
const REACH = 2.6;

export interface ExplorerOptions {
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  store: PortfolioStore;
  nav: NavWorld;
  zones: Zone[];
  spawns: Record<PlaceId, PlayerPose>;
  reducedMotion: boolean;
  interactables: () => Interactable[];
  /** Esc with the mouse free, or the HUD's leave button. */
  onEscape(): void;
  onMenu(): void;
}

export class Explorer {
  readonly player: Player;
  readonly controls: Controls;
  active = false;
  /** 0 indoors, 1 outdoors, eased (drives exposure and sky light). */
  outdoor = 0;
  private outdoorGoal = 0;
  private target: Interactable | null = null;
  private zoneTimer = 0;
  private readonly history: PlayerPose[] = [];
  private readonly raycaster = new Raycaster();
  private readonly center = new Vector2(0, 0);
  private readonly hit = new Vector3();
  private readonly feet = new Vector3();
  private toastTimer = 0;

  constructor(private readonly o: ExplorerOptions) {
    this.player = new Player(o.nav, o.reducedMotion);
    this.controls = new Controls(o.canvas, o.store.touch, {
      interact: () => this.interact(),
      escape: () => o.onEscape(),
      menu: () => o.onMenu(),
      lockChange: (locked) => o.store.setState({ locked }),
    });
  }

  start(pose: PlayerPose) {
    this.player.place(pose);
    this.controls.attach();
    this.active = true;
    this.zoneTimer = 0;
    this.history.length = 0;
    this.o.store.setState({ canGoBack: false });
    this.updateZone(true);
  }

  stop() {
    this.active = false;
    this.controls.detach();
    this.target = null;
    const t = this.o.store.touch;
    t.moveX = t.moveY = t.lookX = t.lookY = 0;
    this.o.store.setState({ hint: null, hintLocked: false, place: "", locked: false, toast: null });
  }

  /** The pose the camera should have, for blending a transition into first person. */
  pose(): PlayerPose {
    return { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.yaw, pitch: this.player.pitch };
  }

  resize(width: number, height: number) {
    const cam = this.o.camera;
    const aspect = width / height;
    // ~68 degrees vertical on landscape screens; keep ~80 horizontal on portrait ones
    const vfov = aspect >= 1.2 ? 66 : MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(40)) / aspect));
    cam.fov = Math.min(95, Math.max(62, vfov));
    cam.updateProjectionMatrix();
  }

  /** Jump to a place; the previous spot is remembered for "back". */
  teleport(place: PlaceId) {
    const pose = this.o.spawns[place];
    if (!pose) return;
    this.history.push(this.pose());
    if (this.history.length > 10) this.history.shift();
    this.player.place(pose);
    this.o.store.setState({ canGoBack: true });
    this.updateZone(true);
  }

  back() {
    const pose = this.history.pop();
    if (!pose) return;
    this.player.place(pose);
    this.o.store.setState({ canGoBack: this.history.length > 0 });
    this.updateZone(true);
  }

  update(dt: number) {
    if (!this.active) return;
    const look = this.controls.consumeLook(dt);
    this.player.look(look.yaw, look.pitch);
    this.player.update(dt, this.controls.move());
    this.player.applyCamera(this.o.camera);
    this.o.camera.updateMatrixWorld();
    this.aim();
    this.zoneTimer -= dt;
    if (this.zoneTimer <= 0) {
      this.zoneTimer = 0.25;
      this.updateZone(false);
    }
    this.outdoor = this.o.reducedMotion ? this.outdoorGoal : MathUtils.damp(this.outdoor, this.outdoorGoal, 1.6, dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.o.store.setState({ toast: null });
    }
  }

  /** Point under the crosshair, within reach and not behind a wall. */
  private aim() {
    this.raycaster.setFromCamera(this.center, this.o.camera);
    const ray = this.raycaster.ray;
    let best: Interactable | null = null;
    let bestDist = REACH;
    for (const it of this.o.interactables()) {
      if (it.box.containsPoint(ray.origin)) continue;
      if (!ray.intersectBox(it.box, this.hit)) continue;
      const d = this.hit.distanceTo(ray.origin);
      if (d < bestDist) {
        bestDist = d;
        best = it;
      }
    }
    if (best && this.o.nav.wallDistance(ray, bestDist) < bestDist - 0.05) best = null;
    this.target = best;
    this.o.store.setState({ hint: best ? best.label() : null, hintLocked: best?.locked?.() ?? false });
  }

  interact() {
    if (!this.active) return;
    const t = this.target;
    if (!t) return;
    this.feet.set(this.player.pos.x, this.player.pos.y + EYE_HEIGHT, this.player.pos.z);
    const message = t.act(this.feet);
    if (message) this.toast(message);
    // labels change after acting (open -> close)
    this.o.store.setState({ hint: t.label(), hintLocked: t.locked?.() ?? false });
  }

  toast(message: string) {
    const s = this.o.store.getState();
    this.o.store.setState({ toast: message, toastId: s.toastId + 1 });
    this.toastTimer = 3.2;
  }

  private updateZone(force: boolean) {
    const p = this.player.pos;
    let zone: Zone | null = null;
    for (const z of this.o.zones) {
      if (p.x >= z.x0 && p.x <= z.x1 && p.z >= z.z0 && p.z <= z.z1 && p.y >= z.y0 && p.y <= z.y1) {
        zone = z;
        break;
      }
    }
    this.outdoorGoal = zone?.outdoor ? 1 : 0;
    if (force) this.outdoor = this.outdoorGoal;
    this.o.store.setState({ place: zone ? `${zone.label} · ${zone.floor}` : "" });
  }

  dispose() {
    this.controls.dispose();
  }
}
