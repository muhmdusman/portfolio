import { Box3, type Camera, Group, type Material, MeshStandardMaterial, PointLight, SRGBColorSpace, type Texture, TextureLoader, Vector3 } from "three";
import type { PlaceId } from "@/lib/house";
import { NavWorld } from "../explore/Nav";
import type { PlayerPose } from "../explore/Player";
import { textureQuality } from "../core/textures";
import { Builder } from "./Builder";
import type { Door } from "./Door";
import { HOUSE, LEVELS, MUMTY, OUTER, PLOT, STAIR } from "./layout";
import { createHouseMaterials, yieldToMain } from "./materials";
import { buildGroundFloor } from "./rooms/ground";
import { buildOutdoors } from "./rooms/outdoors";
import { buildRooftop } from "./rooms/rooftop";
import { buildUpperFloor } from "./rooms/upper";
import { buildShell } from "./Shell";
import { createSky, SUN_DIRECTION, type SkyParts } from "./Sky";
import type { Interactable, RoomContext, Zone } from "./types";

/**
 * The explorable house around the studio. Built once, lazily (it takes a
 * few hundred milliseconds of main-thread time, spread over idle slices),
 * and kept hidden until the visitor opens the studio door.
 */

export interface HouseOptions {
  mobile: boolean;
  reducedMotion: boolean;
  /** Point lights in the rooms (desktop). */
  roomLights: boolean;
  fonts: { sans: string; mono: string };
}

export interface HouseParts {
  root: Group;
  sky: SkyParts;
  nav: NavWorld;
  doors: Door[];
  interactables: Interactable[];
  zones: Zone[];
  spawns: Record<PlaceId, PlayerPose>;
  sunDirection: Vector3;
  /** What the sun's shadow camera has to cover. */
  shadowBounds: Box3;
  lights: PointLight[];
  /** Advances doors and animations. Returns true when something that casts shadows moved. */
  update(dt: number, time: number, camera: Camera): boolean;
  setViewer(p: Vector3): void;
  dispose(): void;
}

const [L0, L1, L2] = LEVELS;

const ZONES: Zone[] = [
  { label: "Staircase", floor: "Ground floor", x0: STAIR.B0, x1: HOUSE.x1, z0: STAIR.landing0, z1: STAIR.flight1, y0: 0.2, y1: L1 - 0.2 },
  { label: "Staircase", floor: "First floor", x0: STAIR.B0, x1: HOUSE.x1, z0: STAIR.landing0, z1: STAIR.flight1, y0: L1 + 0.2, y1: L2 - 0.2 },
  { label: "Stair tower", floor: "Roof", x0: STAIR.B0, x1: HOUSE.x1, z0: STAIR.landing0, z1: HOUSE.z1, y0: L2 - 0.2, y1: L2 + 3 },
  { label: "Rooftop", floor: "Open air", x0: OUTER.x0, x1: OUTER.x1, z0: OUTER.z0, z1: OUTER.z1, y0: L2 - 0.2, y1: L2 + 4, outdoor: true },
  { label: "Upstairs lounge", floor: "First floor", x0: 6.6, x1: HOUSE.x1, z0: -0.6, z1: HOUSE.z1, y0: L1 - 0.2, y1: L2 - 0.2 },
  { label: "Studio", floor: "Ground floor", x0: -2.4, x1: 2.4, z0: -2.4, z1: 2.4, y0: -0.2, y1: 3 },
  { label: "Kitchen", floor: "Ground floor", x0: HOUSE.x0, x1: 6.66, z0: HOUSE.z0, z1: -1.2, y0: -0.2, y1: 3 },
  { label: "Bathroom", floor: "Ground floor", x0: 6.66, x1: 9.06, z0: HOUSE.z0, z1: -1.26, y0: -0.2, y1: 3 },
  { label: "Bedroom", floor: "Ground floor", x0: 9.06, x1: HOUSE.x1, z0: HOUSE.z0, z1: -0.54, y0: -0.2, y1: 3 },
  { label: "Staircase", floor: "Ground floor", x0: STAIR.B0, x1: HOUSE.x1, z0: STAIR.flight1, z1: HOUSE.z1, y0: -0.2, y1: 3 },
  { label: "Entrance hall", floor: "Ground floor", x0: 9.06, x1: STAIR.B0, z0: -0.54, z1: OUTER.z1, y0: -0.2, y1: 3 },
  { label: "Living room", floor: "Ground floor", x0: HOUSE.x0, x1: 9.06, z0: -1.2, z1: HOUSE.z1, y0: -0.2, y1: 3 },
  { label: "Front garden", floor: "Outside", x0: PLOT.x0, x1: PLOT.x1, z0: PLOT.z0, z1: PLOT.z1, y0: -1, y1: 3, outdoor: true },
];

const SPAWNS: Record<PlaceId, PlayerPose> = {
  studio: { x: 0.9, y: L0, z: 1.0, yaw: 0.35 },
  living: { x: 5.0, y: L0, z: 1.25, yaw: -2.6 },
  kitchen: { x: 6.1, y: L0, z: -2.35, yaw: Math.PI / 2 },
  bedroom: { x: 11.0, y: L0, z: -1.35, yaw: 0.1 },
  bathroom: { x: 7.7, y: L0, z: -1.75, yaw: 0.2 },
  stairs: { x: 12.5, y: L0, z: 3.85, yaw: 0 },
  lounge: { x: 10.4, y: L1, z: 3.6, yaw: Math.PI / 2 - 0.3 },
  rooftop: { x: 9.6, y: L2, z: 3.4, yaw: Math.PI / 2 + 0.25 },
};

export async function createHouse(opts: HouseOptions): Promise<HouseParts> {
  const root = new Group();
  root.name = "house";
  const nav = new NavWorld();
  const { mats, dispose: disposeMats } = await createHouseMaterials();
  const b = new Builder(root, nav, mats);
  const interactables: Interactable[] = [];
  const doors: Door[] = [];
  const updates: Array<(dt: number, t: number) => void> = [];
  const disposables: Array<{ dispose(): void }> = [];
  const lights: PointLight[] = [];
  const viewer = new Vector3();
  let shadowsDirty = false;

  const glowOff = new MeshStandardMaterial({ color: "#d8d2c8", roughness: 0.4 });
  disposables.push(glowOff);
  const loader = new TextureLoader();
  const textureCache = new Map<string, Promise<{ texture: Texture; image: HTMLImageElement }>>();

  const ctx: RoomContext = {
    b,
    interact: interactables,
    doors,
    updates,
    disposables,
    light(x, y, z, intensity = 6, distance = 7, color = "#ffd7a6") {
      if (!opts.roomLights) return null;
      const l = new PointLight(color, intensity, distance, 2);
      l.position.set(x, y, z);
      l.castShadow = false;
      root.add(l);
      lights.push(l);
      return l;
    },
    glow: mats.bulb,
    glowOff,
    mobile: opts.mobile,
    reducedMotion: opts.reducedMotion,
    fonts: opts.fonts,
    loadTexture(src, onLoad) {
      let p = textureCache.get(src);
      if (!p) {
        p = loader.loadAsync(src).then((texture) => {
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = textureQuality.anisotropy;
          disposables.push(texture);
          return { texture, image: texture.image as HTMLImageElement };
        });
        textureCache.set(src, p);
      }
      // every user gets its own copy so repeat/offset can differ
      p.then(({ texture, image }) => {
        const t = texture.clone();
        t.needsUpdate = true;
        disposables.push(t);
        onLoad(t, image);
      }).catch(() => {
        /* keep the placeholder */
      });
    },
    invalidateShadows() {
      shadowsDirty = true;
    },
    viewer,
  };

  const shell = buildShell(b);
  doors.push(...shell.doors);
  await yieldToMain();
  buildGroundFloor(ctx);
  await yieldToMain();
  buildUpperFloor(ctx);
  await yieldToMain();
  buildRooftop(ctx);
  await yieldToMain();
  const outdoors = buildOutdoors(ctx);
  b.finishDecals();
  const sky = createSky(opts.mobile);
  root.add(sky.mesh);

  for (const d of doors) {
    if (interactables.some((i) => i.id === d.pivot.name)) continue;
    interactables.push({
      id: d.pivot.name,
      box: d.box,
      label: () => d.label(),
      act: (from) => d.toggle(from),
      locked: () => Boolean(d.opts.locked),
    });
  }

  const shadowBounds = new Box3(new Vector3(-9, -0.5, -11), new Vector3(19, MUMTY.top + 2, 12));

  return {
    root,
    sky,
    nav,
    doors,
    interactables,
    zones: ZONES,
    spawns: SPAWNS,
    sunDirection: SUN_DIRECTION.clone(),
    shadowBounds,
    lights,
    update(dt, time, camera) {
      let moved = shadowsDirty;
      shadowsDirty = false;
      for (const d of doors) if (d.update(dt, opts.reducedMotion)) moved = true;
      for (const u of updates) u(dt, time);
      outdoors.update(dt, time);
      sky.update(time, camera.position);
      return moved;
    },
    setViewer(p) {
      viewer.copy(p);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      sky.dispose();
      disposeMats();
      root.traverse((o) => {
        const g = (o as { geometry?: { dispose(): void } }).geometry;
        g?.dispose();
        const m = (o as { material?: Material | Material[] }).material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m?.dispose();
      });
    },
  };
}
