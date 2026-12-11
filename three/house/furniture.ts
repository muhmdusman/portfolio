import {
  Color,
  CylinderGeometry,
  Euler,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  MeshStandardMaterial,
} from "three";
import { mulberry32 } from "../core/math";
import type { Builder } from "./Builder";

/**
 * Furniture and decor, modelled at real-world sizes. Every piece is built
 * in its own frame (origin on the floor at its centre, facing +z) and
 * placed with a position and a turn about y. Colliders and contact shadows
 * are added in world space.
 */

export interface Place {
  x: number;
  y?: number;
  z: number;
  rot?: number;
}

/** World AABB of a local rectangle under a placement; adds it as a collider. */
export function collideLocal(b: Builder, p: Place, lx0: number, lz0: number, lx1: number, lz1: number, y0: number, y1: number) {
  const c = Math.cos(p.rot ?? 0);
  const s = Math.sin(p.rot ?? 0);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [lx, lz] of [
    [lx0, lz0],
    [lx1, lz0],
    [lx1, lz1],
    [lx0, lz1],
  ]) {
    const x = p.x + lx * c + lz * s;
    const z = p.z - lx * s + lz * c;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  const y = p.y ?? 0;
  b.nav.box(minX, minZ, maxX, maxZ, y + y0, y + y1);
}

function at(b: Builder, p: Place) {
  return b.push(p.x, p.y ?? 0, p.z, p.rot ?? 0);
}

// ------------------------------------------------------------------------------ seating

export function sofa(b: Builder, p: Place, o: { w?: number; d?: number; fabric: Material; cushions?: Material[]; legs?: Material }) {
  const m = b.m;
  const w = o.w ?? 2.2;
  const d = o.d ?? 0.92;
  at(b, p);
  const f = o.fabric;
  const legs = o.legs ?? m.walnut;
  // tapered legs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.022, 0.014, 0.12, legs, sx * (w / 2 - 0.1), 0.06, sz * (d / 2 - 0.1), { seg: 10 });
  b.rbox(w, 0.2, d, 0.04, f, 0, 0.22, 0);
  // back and arms
  b.rbox(w, 0.5, 0.2, 0.06, f, 0, 0.55, -d / 2 + 0.1);
  b.rbox(0.18, 0.36, d, 0.07, f, -w / 2 + 0.09, 0.46, 0);
  b.rbox(0.18, 0.36, d, 0.07, f, w / 2 - 0.09, 0.46, 0);
  // seat and back cushions with a soft crown
  const seats = w > 1.8 ? 3 : 2;
  const cw = (w - 0.36) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + 0.18 + cw * (i + 0.5);
    b.rbox(cw - 0.012, 0.15, d - 0.26, 0.06, f, x, 0.39, 0.07, { seg: 4 });
    b.rbox(cw - 0.02, 0.42, 0.16, 0.07, f, x, 0.66, -d / 2 + 0.26, { rotX: -0.12, seg: 4 });
  }
  // throw pillows
  (o.cushions ?? []).forEach((mat, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    b.rbox(0.42, 0.4, 0.13, 0.07, mat, side * (w / 2 - 0.42 - Math.floor(i / 2) * 0.32), 0.68, -d / 2 + 0.36, { rotX: -0.25, rotZ: side * 0.1, seg: 4 });
  });
  b.pop();
  collideLocal(b, p, -w / 2, -d / 2, w / 2, d / 2, 0, 0.8);
  b.blob(p.x, p.z, w, d, p.y ?? 0, 0.8, p.rot ?? 0);
}

export function armchair(b: Builder, p: Place, fabric: Material, wood = b.m.walnut) {
  const w = 0.78;
  const d = 0.8;
  at(b, p);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.02, 0.013, 0.16, wood, sx * 0.31, 0.08, sz * 0.31, { seg: 10 });
  b.rbox(w, 0.16, d, 0.04, fabric, 0, 0.24, 0);
  b.rbox(w, 0.5, 0.16, 0.06, fabric, 0, 0.56, -d / 2 + 0.08, { rotX: -0.08 });
  b.rbox(0.12, 0.3, d - 0.05, 0.05, fabric, -w / 2 + 0.06, 0.45, 0.02);
  b.rbox(0.12, 0.3, d - 0.05, 0.05, fabric, w / 2 - 0.06, 0.45, 0.02);
  b.rbox(w - 0.26, 0.13, d - 0.22, 0.05, fabric, 0, 0.385, 0.06, { seg: 4 });
  b.pop();
  collideLocal(b, p, -w / 2, -d / 2, w / 2, d / 2, 0, 0.8);
  b.blob(p.x, p.z, w, d, p.y ?? 0, 0.7, p.rot ?? 0);
}

/** Dining chair with a curved back rail. */
export function diningChair(b: Builder, p: Place, wood: Material, seat: Material) {
  at(b, p);
  for (const [x, z] of [
    [-0.2, -0.19],
    [0.2, -0.19],
    [-0.2, 0.19],
    [0.2, 0.19],
  ]) {
    b.cyl(0.018, 0.014, 0.45, wood, x, 0.225, z, { seg: 8 });
  }
  b.rbox(0.46, 0.045, 0.44, 0.015, wood, 0, 0.47, 0);
  b.rbox(0.42, 0.03, 0.4, 0.015, seat, 0, 0.505, 0.01);
  for (const x of [-0.2, 0.2]) b.cyl(0.014, 0.014, 0.4, wood, x, 0.7, -0.2, { seg: 8 });
  b.rbox(0.46, 0.09, 0.025, 0.012, wood, 0, 0.86, -0.205, { rotX: 0.08 });
  b.pop();
  b.blob(p.x, p.z, 0.46, 0.46, p.y ?? 0, 0.45, p.rot ?? 0);
}

export function barStool(b: Builder, p: Place) {
  const m = b.m;
  at(b, p);
  b.cyl(0.18, 0.18, 0.045, m.lightWood, 0, 0.66, 0, { seg: 24 });
  b.cyl(0.02, 0.02, 0.62, m.blackMetal, 0, 0.33, 0, { seg: 10 });
  b.mesh(new TorusGeometry(0.15, 0.01, 6, 24), m.blackMetal, 0, 0.26, 0, { rotX: Math.PI / 2 });
  b.cyl(0.17, 0.2, 0.02, m.blackMetal, 0, 0.01, 0, { seg: 24 });
  b.pop();
  b.blob(p.x, p.z, 0.35, 0.35, p.y ?? 0, 0.4);
}

// ------------------------------------------------------------------------------ tables

export function coffeeTable(b: Builder, p: Place, w = 1.1, d = 0.6) {
  const m = b.m;
  at(b, p);
  b.rbox(w, 0.04, d, 0.012, m.walnut, 0, 0.4, 0);
  b.rbox(w - 0.08, 0.025, d - 0.08, 0.008, m.walnut, 0, 0.12, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.035, 0.38, 0.035, m.blackMetal, sx * (w / 2 - 0.06), 0.2, sz * (d / 2 - 0.06));
  b.pop();
  collideLocal(b, p, -w / 2, -d / 2, w / 2, d / 2, 0, 0.44);
  b.blob(p.x, p.z, w, d, p.y ?? 0, 0.55, p.rot ?? 0);
}

export function sideTable(b: Builder, p: Place, h = 0.55) {
  const m = b.m;
  at(b, p);
  b.cyl(0.24, 0.24, 0.03, m.walnut, 0, h, 0, { seg: 28 });
  b.cyl(0.025, 0.025, h, m.blackMetal, 0, h / 2, 0, { seg: 10 });
  b.cyl(0.16, 0.18, 0.02, m.blackMetal, 0, 0.01, 0, { seg: 24 });
  b.pop();
  collideLocal(b, p, -0.24, -0.24, 0.24, 0.24, 0, h);
  b.blob(p.x, p.z, 0.4, 0.4, p.y ?? 0, 0.4);
}

// ------------------------------------------------------------------------------ lighting fixtures

/** A turned lamp shade (lathe), open at both ends. */
function shadeGeometry(rTop: number, rBottom: number, h: number) {
  const pts = [new Vector2(rBottom, 0), new Vector2(rTop, h)];
  return new LatheGeometry(pts, 32);
}

export function floorLamp(b: Builder, p: Place, shade: Material, glow: Material) {
  const m = b.m;
  at(b, p);
  b.cyl(0.15, 0.16, 0.025, m.blackMetal, 0, 0.012, 0, { seg: 24 });
  b.cyl(0.011, 0.011, 1.45, m.brass, 0, 0.74, 0, { seg: 10 });
  b.mesh(shadeGeometry(0.15, 0.22, 0.3), shade, 0, 1.38, 0, { cast: false });
  b.sphere(0.04, glow, 0, 1.45, 0, { cast: false, receive: false });
  b.pop();
  collideLocal(b, p, -0.16, -0.16, 0.16, 0.16, 0, 1.7);
  b.blob(p.x, p.z, 0.25, 0.25, p.y ?? 0, 0.4);
}

export function tableLamp(b: Builder, p: Place, shade: Material, glow: Material, base = b.m.ceramic) {
  at(b, p);
  const pts = [new Vector2(0, 0), new Vector2(0.07, 0.005), new Vector2(0.085, 0.08), new Vector2(0.06, 0.2), new Vector2(0.02, 0.26), new Vector2(0.012, 0.3)];
  b.mesh(new LatheGeometry(pts, 24), base, 0, 0, 0);
  b.mesh(shadeGeometry(0.1, 0.15, 0.2), shade, 0, 0.28, 0, { cast: false });
  b.sphere(0.03, glow, 0, 0.34, 0, { cast: false, receive: false });
  b.pop();
}

/** Ceiling pendant: cord, canopy and a dome shade. */
export function pendant(b: Builder, x: number, ceilingY: number, z: number, drop: number, shade: Material, glow: Material, r = 0.2) {
  const m = b.m;
  b.cyl(0.05, 0.05, 0.02, m.blackMetal, x, ceilingY - 0.01, z, { seg: 16, cast: false });
  b.cyl(0.004, 0.004, drop, m.plasticBlack, x, ceilingY - drop / 2, z, { seg: 6, cast: false });
  const pts: Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 0.5;
    pts.push(new Vector2(Math.sin(a) * r + 0.012, Math.cos(a) * r * 0.75));
  }
  const g = new LatheGeometry(pts.reverse(), 32);
  b.mesh(g, shade, x, ceilingY - drop - r * 0.75, z, { cast: false });
  b.sphere(0.045, glow, x, ceilingY - drop - r * 0.72, z, { cast: false, receive: false });
}

/** A flush ceiling light: a glowing disc with a thin trim ring. */
export function ceilingLight(b: Builder, x: number, y: number, z: number, glow: Material, r = 0.22) {
  b.cyl(r + 0.015, r + 0.015, 0.03, b.m.plasticWhite, x, y - 0.015, z, { seg: 32, cast: false });
  b.cyl(r, r, 0.012, glow, x, y - 0.034, z, { seg: 32, cast: false, receive: false });
}

// ------------------------------------------------------------------------------ plants

export type PlantKind = "fig" | "snake" | "bush" | "palm" | "herb";

/** Potted plant: a lathe pot, soil, stems and instanced leaf cards. */
export function plant(b: Builder, p: Place, kind: PlantKind, pot: Material, scale = 1, seed = 1, flowers = false) {
  const m = b.m;
  const rand = mulberry32(seed * 97 + kind.length);
  at(b, p);
  const pr = (kind === "herb" ? 0.08 : kind === "bush" ? 0.24 : 0.17) * scale;
  const ph = pot === m.soil ? 0 : (kind === "herb" ? 0.12 : kind === "bush" ? 0.42 : 0.34) * scale;
  const potPts = [new Vector2(0, 0), new Vector2(pr * 0.78, 0), new Vector2(pr, ph * 0.92), new Vector2(pr * 1.04, ph), new Vector2(pr * 0.92, ph)];
  // planted straight into a bed (pot = soil): no pot of its own
  if (pot !== m.soil) {
    b.mesh(new LatheGeometry(potPts, 28), pot, 0, 0, 0);
    b.cyl(pr * 0.92, pr * 0.92, 0.01, m.soil, 0, ph - 0.02, 0, { seg: 20, cast: false });
  }

  const count = kind === "fig" ? 34 : kind === "snake" ? 11 : kind === "bush" ? 60 : kind === "palm" ? 14 : 22;
  const leafGeo = new PlaneGeometry(kind === "snake" ? 0.07 : kind === "palm" ? 0.12 : 0.16, kind === "snake" ? 0.6 : kind === "palm" ? 0.62 : 0.22);
  leafGeo.translate(0, (leafGeo.parameters.height ?? 0.2) / 2, 0);
  const inst = new InstancedMesh(leafGeo, m.leaf, count);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const mat4 = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const sc = new Vector3();
  const pos = new Vector3();
  // bougainvillea-style bushes mix magenta bracts in with the leaves
  const tints = [...["#3d8a4b", "#2f7a3f", "#4f9a55", "#286b39", "#5aa25c"], ...(flowers ? ["#c2185b", "#d81b60", "#e0457b", "#c2185b"] : [])].map(
    (c) => new Color(c),
  );
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    let h: number;
    let r: number;
    if (kind === "fig") {
      // a small tree: leaves clustered on a crown above a bare trunk
      h = (0.9 + rand() * 0.75) * scale;
      r = (0.08 + rand() * 0.3) * scale * (1 - Math.abs(h / scale - 1.25) * 0.6);
      e.set(-0.6 - rand() * 0.9, a, (rand() - 0.5) * 0.6);
      sc.setScalar((1.2 + rand() * 0.6) * scale);
    } else if (kind === "snake") {
      h = ph;
      r = rand() * 0.07 * scale;
      e.set((rand() - 0.5) * 0.35, a, (rand() - 0.5) * 0.35);
      sc.set(scale, (0.6 + rand() * 0.6) * scale, scale);
    } else if (kind === "palm") {
      h = ph + rand() * 0.12 * scale;
      r = 0.02;
      e.set(-0.5 - rand() * 0.6, a, 0);
      sc.set(scale * 1.2, (0.9 + rand() * 0.5) * scale, scale);
    } else if (kind === "bush") {
      h = ph + (0.05 + rand() * 0.45) * scale;
      r = (0.05 + rand() * 0.22) * scale;
      e.set(-0.4 - rand() * 1.2, a, (rand() - 0.5) * 0.8);
      sc.setScalar((0.9 + rand() * 0.5) * scale);
    } else {
      h = ph + rand() * 0.08 * scale;
      r = rand() * 0.05 * scale;
      e.set(-0.3 - rand() * 0.8, a, 0);
      sc.setScalar(0.5 * scale);
    }
    pos.set(Math.cos(a) * r, h, Math.sin(a) * r);
    q.setFromEuler(e);
    mat4.compose(pos, q, sc);
    inst.setMatrixAt(i, mat4);
    inst.setColorAt(i, tints[Math.floor(rand() * tints.length)]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  b.add(inst);
  if (kind === "fig" || kind === "palm") {
    const trunkH = (kind === "fig" ? 1.0 : 0.25) * scale;
    b.cyl(0.012 * scale, 0.02 * scale, trunkH, m.bark, 0, ph + trunkH / 2 - 0.02, 0, { seg: 8 });
  }
  b.pop();
  if (kind !== "herb") collideLocal(b, p, -pr, -pr, pr, pr, 0, 1);
  b.blob(p.x, p.z, pr * 1.6, pr * 1.6, p.y ?? 0, 0.55);
}

// ------------------------------------------------------------------------------ wall decor

/** A framed print on a wall. `rot` turns it to face +z by default. */
export function framed(b: Builder, p: Place & { y: number }, w: number, h: number, art: Material, frame = b.m.walnut, mat = true) {
  b.push(p.x, p.y, p.z, p.rot ?? 0);
  const t = 0.03;
  b.box(w, h, t, frame, 0, 0, t / 2, { cast: false });
  const inner = mat ? 0.06 : 0.0;
  if (mat) b.box(w - 0.05, h - 0.05, 0.004, b.m.paper, 0, 0, t + 0.002, { cast: false });
  b.mesh(new PlaneGeometry(w - 0.05 - inner * 2, h - 0.05 - inner * 2), art, 0, 0, t + 0.006, { cast: false, keepUV: true });
  b.pop();
}

export function artMaterial(map: Texture) {
  return new MeshStandardMaterial({ map, roughness: 0.85 });
}

/** A row of books between x0 and x1 (local frame of the current push), spines facing +z. */
export function books(b: Builder, x0: number, x1: number, y: number, z: number, depth: number, seed: number, maxH = 0.3) {
  const rand = mulberry32(seed);
  const colors = ["#3d5a80", "#c45c4a", "#e6dcc8", "#2f6f62", "#c6a15b", "#5c4d7a", "#3a4e72", "#b56a52", "#2a3550", "#8a9a5b", "#d8c9a8"];
  let x = x0 + 0.01;
  while (x < x1 - 0.04) {
    const w = 0.024 + rand() * 0.035;
    const h = maxH * (0.62 + rand() * 0.38);
    const lean = rand() > 0.93 && x < x1 - 0.2;
    b.box(w, h, depth * (0.75 + rand() * 0.22), b.m.tinted, x + w / 2 + (lean ? 0.03 : 0), y + h / 2 - (lean ? 0.008 : 0), z, {
      color: colors[Math.floor(rand() * colors.length)],
      rotZ: lean ? -0.25 : 0,
      cast: false,
    });
    x += w + 0.003 + (lean ? 0.08 : 0);
    // a gap with a small object now and then
    if (rand() > 0.9) x += 0.08 + rand() * 0.1;
  }
}

/** A turned vase or bowl from a profile. */
export function vessel(b: Builder, x: number, y: number, z: number, profile: Array<[number, number]>, mat: Material) {
  return b.mesh(
    new LatheGeometry(
      profile.map(([r, h]) => new Vector2(r, h)),
      28,
    ),
    mat,
    x,
    y,
    z,
  );
}

/** Curtains: a few soft folds, hung from a rod above an opening. Built in a wall's frame. */
export function curtains(b: Builder, axis: "x" | "z", at: number, inside: number, from: number, to: number, floor: number, top: number, mat = b.m.curtain) {
  const m = b.m;
  // clear of the wall face (walls are at most 20 cm thick)
  const n = at + 0.19 * inside;
  const rodY = top + 0.12;
  const len = to - from + 0.5;
  const mid = (from + to) / 2;
  if (axis === "x") b.mesh(new CylinderGeometry(0.012, 0.012, len, 8), m.brass, mid, rodY, n, { rotZ: Math.PI / 2, cast: false });
  else b.mesh(new CylinderGeometry(0.012, 0.012, len, 8), m.brass, n, rodY, mid, { rotX: Math.PI / 2, cast: false });
  // two gathered panels, one at each side of the window
  for (const side of [-1, 1]) {
    const u = side < 0 ? from - 0.18 : to + 0.18;
    const folds = 5;
    for (let i = 0; i < folds; i++) {
      const du = (i - (folds - 1) / 2) * 0.07;
      const dn = (i % 2 ? 0.03 : -0.01) * inside;
      const h = rodY - floor - 0.04;
      if (axis === "x") b.rbox(0.085, h, 0.035, 0.015, mat, u + du, floor + 0.02 + h / 2, n + dn, { cast: true });
      else b.rbox(0.035, h, 0.085, 0.015, mat, n + dn, floor + 0.02 + h / 2, u + du, { cast: true });
    }
  }
}

/** A rug with its own texture, a few millimetres thick. */
export function rug(b: Builder, map: Texture, x: number, y: number, z: number, w: number, d: number, rot = 0) {
  const top = new MeshStandardMaterial({ map, roughness: 0.97 });
  b.mesh(new PlaneGeometry(w, d), top, x, y + 0.009, z, { rotX: -Math.PI / 2, rotZ: rot, cast: false, keepUV: true });
  b.push(x, y, z, rot);
  b.box(w, 0.008, d, b.m.linen, 0, 0.004, 0, { cast: false });
  b.pop();
  return top;
}
