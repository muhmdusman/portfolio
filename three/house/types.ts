import type { Box3, Material, PointLight, Texture, Vector3 } from "three";
import type { Builder } from "./Builder";
import type { Door } from "./Door";

/** Something the crosshair can point at: a door, a lamp, a picture... */
export interface Interactable {
  id: string;
  /** World-space bounds used for aiming. Doors update theirs as they swing. */
  box: Box3;
  label(): string;
  /** Do it. Returns a short message for the HUD, if any. */
  act(from: Vector3): string | null | void;
  /** Shown dimmed (e.g. a locked door). */
  locked?(): boolean;
}

export interface Zone {
  label: string;
  floor: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
  outdoor?: boolean;
}

export interface RoomContext {
  b: Builder;
  interact: Interactable[];
  doors: Door[];
  /** Per-frame animation hooks (clothes in the breeze, the TV slideshow...). */
  updates: Array<(dt: number, time: number) => void>;
  disposables: Array<{ dispose(): void }>;
  /** Adds a warm room light (desktop only). Returns null when lights are skipped. */
  light(x: number, y: number, z: number, intensity?: number, distance?: number, color?: string): PointLight | null;
  /** Emissive "on" material for lamps; switch between it and `glowOff`. */
  glow: Material;
  glowOff: Material;
  mobile: boolean;
  reducedMotion: boolean;
  fonts: { sans: string; mono: string };
  /** Loads an image texture (project screenshots), resolved later. */
  loadTexture(src: string, onLoad: (t: Texture, image: HTMLImageElement) => void): void;
  /** Ask the world to refresh the shadow map (something static moved). */
  invalidateShadows(): void;
  /** For interactions that need the visitor's position. */
  readonly viewer: Vector3;
}
