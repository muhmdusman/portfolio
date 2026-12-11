import { Group, type Material, Object3D, PlaneGeometry } from "three";
import { ROOM } from "../objects/Room";
import type { Builder, Opening } from "./Builder";
import { Door } from "./Door";
import {
  CEILING,
  DOOR_H,
  DOORS,
  EXT_WALL,
  FRONT_DOOR,
  GROUND_Y,
  HOUSE,
  INT_WALL,
  LEVELS,
  MUMTY,
  OUTER,
  PARAPET,
  ROOF_DOOR,
  SLAB,
  STAIR,
  STUDIO_DOOR,
} from "./layout";
import { buildStairs, glassBalustrade } from "./Stairs";

/**
 * Structure: floors, slabs, walls with their openings, windows, door frames
 * and leaves, the stair, parapets, the stair tower and the studio annex.
 */

type Axis = "x" | "z";
const [L0, L1, L2] = LEVELS;
const C1 = L1 - SLAB; // first-floor ceiling... of the ground floor (3.1)
const C2 = L2 - SLAB; // ceiling of the first floor (6.5)

/** Box in wall coordinates: `u` along the wall, `n` across it (positive towards `inside`). */
function boxUN(
  b: Builder,
  axis: Axis,
  at: number,
  inside: number,
  u0: number,
  u1: number,
  y0: number,
  y1: number,
  n0: number,
  n1: number,
  mat: Material,
  cast = true,
) {
  const a = at + Math.min(n0, n1) * inside;
  const c = at + Math.max(n0, n1) * inside;
  if (axis === "x") return b.span(u0, y0, Math.min(a, c), u1, y1, Math.max(a, c), mat, { cast });
  return b.span(Math.min(a, c), y0, u0, Math.max(a, c), y1, u1, mat, { cast });
}

interface WindowSpec {
  axis: Axis;
  at: number;
  t: number;
  from: number;
  to: number;
  bottom: number;
  top: number;
  /** +1 or -1: which side of the wall is indoors. */
  inside: number;
  glass?: Material;
  mullions?: number;
  sill?: Material | null;
  chajja?: boolean;
}

function windowUnit(b: Builder, w: WindowSpec) {
  const m = b.m;
  const fw = 0.055;
  const fd = 0.07;
  const { axis, at, inside } = w;
  const frame = m.painted;
  // frame sits a little towards the outside of the wall
  const n0 = -0.02 - fd / 2;
  const n1 = -0.02 + fd / 2;
  boxUN(b, axis, at, inside, w.from, w.from + fw, w.bottom, w.top, n0, n1, frame);
  boxUN(b, axis, at, inside, w.to - fw, w.to, w.bottom, w.top, n0, n1, frame);
  boxUN(b, axis, at, inside, w.from, w.to, w.top - fw, w.top, n0, n1, frame);
  boxUN(b, axis, at, inside, w.from, w.to, w.bottom, w.bottom + fw, n0, n1, frame);
  const panes = (w.mullions ?? (w.to - w.from > 1.3 ? 2 : 1)) + 0;
  for (let i = 1; i < panes; i++) {
    const u = w.from + ((w.to - w.from) * i) / panes;
    boxUN(b, axis, at, inside, u - fw / 2, u + fw / 2, w.bottom, w.top, n0, n1, frame);
  }
  // glass
  const gw = w.to - w.from;
  const gh = w.top - w.bottom;
  const glass = new PlaneGeometry(gw, gh);
  const u = (w.from + w.to) / 2;
  const y = (w.bottom + w.top) / 2;
  const n = at - 0.02 * inside;
  if (axis === "x") b.mesh(glass, w.glass ?? m.glass, u, y, n, { cast: false, receive: false, keepUV: true });
  else b.mesh(glass, w.glass ?? m.glass, n, y, u, { rotY: Math.PI / 2, cast: false, receive: false, keepUV: true });
  // interior sill board and exterior drip sill
  if (w.sill !== null) boxUN(b, axis, at, inside, w.from - 0.06, w.to + 0.06, w.bottom - 0.03, w.bottom, -0.01, w.t / 2 + 0.05, w.sill ?? m.quartz);
  boxUN(b, axis, at, inside, w.from - 0.05, w.to + 0.05, w.bottom - 0.05, w.bottom, -w.t / 2 - 0.06, -0.02, m.concrete);
  // a concrete sunshade ("chajja") over the window: it throws a real shadow line
  if (w.chajja !== false) boxUN(b, axis, at, inside, w.from - 0.2, w.to + 0.2, w.top + 0.12, w.top + 0.2, -w.t / 2 - 0.42, -w.t / 2, m.concrete);
}

type LeafStyle = "panel" | "walnut" | "steel" | "cupboard";

/** Leaf meshes in the door's local frame (x along the leaf, z across, y up), with handles. */
function dressLeaf(b: Builder, door: Door, style: LeafStyle) {
  const m = b.m;
  const { width: w, height: h, thickness: t } = door.opts;
  const body = style === "walnut" ? m.walnut : style === "steel" ? m.painted : m.painted;
  const add = (o: Object3D) => door.leaf.add(o);
  const part = (geo: [number, number, number], mat: Material, x: number, y: number, z: number) => {
    const mesh = b.box(geo[0], geo[1], geo[2], mat, x, y, z);
    mesh.removeFromParent();
    add(mesh);
    return mesh;
  };
  part([w, h, t], body, w / 2, h / 2, 0);
  if (style === "panel" || style === "cupboard") {
    // raised panels on both faces
    const rows =
      style === "cupboard"
        ? [[0.95, h * 0.5]]
        : [
            [1.42, 0.82],
            [0.5, 0.68],
          ];
    for (const side of [-1, 1]) {
      for (const [cy, ph] of rows) {
        part([w - 0.22, ph, 0.012], m.painted, w / 2, cy, side * (t / 2 + 0.004));
        part([w - 0.28, ph - 0.06, 0.008], m.plasticWhite, w / 2, cy, side * (t / 2 + 0.01));
      }
    }
  } else if (style === "walnut") {
    for (const side of [-1, 1]) {
      for (let i = 1; i < 4; i++) part([0.006, h - 0.2, 0.006], m.blackMetal, (w * i) / 4, h / 2, side * (t / 2 + 0.002));
    }
  } else {
    // steel door: a small wired-glass window and a kick plate
    for (const side of [-1, 1]) {
      part([w - 0.1, 0.18, 0.006], m.brushed, w / 2, 0.12, side * (t / 2 + 0.003));
      part([0.34, 0.46, 0.008], m.frosted, w / 2, 1.55, side * (t / 2 + 0.004));
    }
  }
  const handles: Object3D[] = [];
  for (const side of [-1, 1]) {
    const rose = b.cyl(0.026, 0.026, 0.012, m.brushed, 0, 0, 0, { rotX: Math.PI / 2, seg: 16, cast: false });
    rose.removeFromParent();
    rose.position.set(w - 0.075, 1.0, side * (t / 2 + 0.006));
    add(rose);
    const handle = new Group();
    handle.position.set(w - 0.075, 1.0, side * (t / 2 + 0.03));
    const lever = b.rbox(0.13, 0.02, 0.022, 0.008, m.brushed, -0.055, 0, 0, { cast: false });
    lever.removeFromParent();
    handle.add(lever);
    add(handle);
    handles.push(handle);
  }
  door.opts.handles = handles;
}

interface DoorwaySpec {
  name: string;
  axis: Axis;
  /** Wall centre line and thickness. */
  at: number;
  t: number;
  /** Opening centre along the wall, width and floor level. */
  c: number;
  w: number;
  y: number;
  h?: number;
  /** Hinge at the low (`-1`) or high (`+1`) end of the opening. */
  hingeEnd: -1 | 1;
  style: LeafStyle;
  locked?: string;
  label?: { open: string; close: string };
  /** Material for the architraves. */
  trim?: Material;
}

function doorway(b: Builder, d: DoorwaySpec) {
  const m = b.m;
  const h = d.h ?? DOOR_H;
  const trim = d.trim ?? m.painted;
  const u0 = d.c - d.w / 2;
  const u1 = d.c + d.w / 2;
  // linings in the reveal and architraves on both faces
  for (const inside of [1, -1]) {
    boxUN(b, d.axis, d.at, inside, u0 - 0.07, u0, d.y, d.y + h + 0.07, d.t / 2, d.t / 2 + 0.018, trim, false);
    boxUN(b, d.axis, d.at, inside, u1, u1 + 0.07, d.y, d.y + h + 0.07, d.t / 2, d.t / 2 + 0.018, trim, false);
    boxUN(b, d.axis, d.at, inside, u0 - 0.07, u1 + 0.07, d.y + h, d.y + h + 0.07, d.t / 2, d.t / 2 + 0.018, trim, false);
  }
  // linings just inside the opening (not coplanar with the wall's end faces)
  boxUN(b, d.axis, d.at, 1, u0, u0 + 0.012, d.y, d.y + h, -d.t / 2, d.t / 2, trim, false);
  boxUN(b, d.axis, d.at, 1, u1 - 0.012, u1, d.y, d.y + h, -d.t / 2, d.t / 2, trim, false);
  boxUN(b, d.axis, d.at, 1, u0, u1, d.y + h - 0.012, d.y + h, -d.t / 2, d.t / 2, trim, false);

  // the threshold inside the wall's thickness is walkable
  if (d.axis === "x") b.nav.floor(u0, d.at - d.t / 2 - 0.01, u1, d.at + d.t / 2 + 0.01, d.y);
  else b.nav.floor(d.at - d.t / 2 - 0.01, u0, d.at + d.t / 2 + 0.01, u1, d.y);

  const gap = 0.016;
  const hingeU = d.hingeEnd < 0 ? u0 + gap : u1 - gap;
  const dirU = d.hingeEnd < 0 ? 1 : -1;
  const door = new Door({
    name: d.name,
    hinge: d.axis === "x" ? { x: hingeU, y: d.y + 0.005, z: d.at } : { x: d.at, y: d.y + 0.005, z: hingeU },
    dir: d.axis === "x" ? { x: dirU, z: 0 } : { x: 0, z: dirU },
    width: d.w - gap * 2,
    height: h - 0.03,
    thickness: 0.042,
    locked: d.locked,
    label: d.label,
  });
  dressLeaf(b, door, d.style);
  b.add(door.pivot);
  b.keep(door.pivot);
  door.attach(b.nav);
  return door;
}

export interface ShellParts {
  doors: Door[];
  /** Doors by role, for spawn points and messages. */
  named: Record<"front" | "bath" | "bed" | "roof" | "cupboard" | "guest" | "study", Door>;
}

export function buildShell(b: Builder): ShellParts {
  const m = b.m;
  const T = EXT_WALL;
  const t = INT_WALL;
  const doors: Door[] = [];
  const W = (
    axis: Axis,
    at: number,
    from: number,
    to: number,
    thickness: number,
    y0: number,
    y1: number,
    neg: Material,
    pos: Material,
    openings: Opening[] = [],
    extra: { aoNeg?: boolean; aoPos?: boolean; aoTop?: boolean; skirtNeg?: Material; skirtPos?: Material } = {},
  ) => b.wall({ axis, at, from, to, thickness, y0, y1, neg, pos, openings, ...extra });

  const xw = OUTER.x0 + 0.02 + (T - 0.02) / 2; // west wall centre (2.51), clear of the studio's own wall face
  const tw = 0.18;
  const xn = OUTER.z0 + T / 2; // north wall centre line (z)
  const xs = OUTER.z1 - T / 2;
  const xe = OUTER.x1 - T / 2;
  const sk = m.painted;

  // ======================================================================= ground floor
  b.begin("ground-shell");
  // plinth and floor finishes
  b.span(OUTER.x0 + 0.02, GROUND_Y - 0.1, OUTER.z0, OUTER.x1, -0.02, OUTER.z1, m.exteriorAccent);
  b.span(HOUSE.x0, -0.02, HOUSE.z0, 6.66, 0, -1.2, m.porcelain);
  b.span(HOUSE.x0, -0.02, -1.2, 9.06, 0, HOUSE.z1, m.oak);
  b.span(6.66, -0.02, HOUSE.z0, 9.06, 0, -1.26, m.slate);
  b.span(9.06, -0.02, HOUSE.z0, HOUSE.x1, 0, HOUSE.z1, m.oak);
  // a brass strip where the kitchen tiles meet the oak
  b.span(HOUSE.x0, 0, -1.208, 6.6, 0.002, -1.192, m.brass, { cast: false });
  b.nav.floor(-ROOM.half, HOUSE.z0, HOUSE.x1, HOUSE.z1, L0);

  // north wall: kitchen window over the sink, a small frosted bathroom window
  const kitchenWin = { from: 3.9, to: 5.1, bottom: 1.08, top: 2.18 };
  const bathWin = { from: 7.45, to: 8.25, bottom: 1.75, top: 2.35 };
  W("x", xn, OUTER.x0 + 0.02, 6.66, T, L0, C1, m.exterior, m.paintWhite, [kitchenWin], { aoNeg: false });
  W("x", xn, 6.66, 9.06, T, L0, C1, m.exterior, m.bathWall, [bathWin], { aoNeg: false });
  W("x", xn, 9.06, OUTER.x1, T, L0, C1, m.exterior, m.paintSage, [], { aoNeg: false, skirtPos: sk });
  windowUnit(b, { axis: "x", at: xn, t: T, inside: 1, ...kitchenWin, sill: m.quartz });
  windowUnit(b, { axis: "x", at: xn, t: T, inside: 1, ...bathWin, glass: m.frosted, mullions: 1 });

  // south wall: the big living-room window, the front door in the hall, a window at the foot of the stairs
  const livingWin = { from: 3.5, to: 5.6, bottom: 0.55, top: 2.35 };
  const front = { from: FRONT_DOOR.x - FRONT_DOOR.w / 2, to: FRONT_DOOR.x + FRONT_DOOR.w / 2, bottom: 0, top: FRONT_DOOR.h };
  const stairWin = { from: 12.15, to: 12.85, bottom: 1.0, top: 2.3 };
  W("x", xs, OUTER.x0 + 0.02, 9.06, T, L0, C1, m.paintWarm, m.exterior, [livingWin], { aoPos: false, skirtNeg: sk });
  W("x", xs, 9.06, OUTER.x1, T, L0, C1, m.paintWhite, m.exterior, [front, stairWin], { aoPos: false, skirtNeg: sk });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...livingWin, mullions: 3, sill: m.lightWood });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...stairWin, sill: m.lightWood });
  const frontDoor = doorway(b, {
    name: "front-door",
    axis: "x",
    at: xs,
    t: T,
    c: FRONT_DOOR.x,
    w: FRONT_DOOR.w,
    y: 0,
    h: FRONT_DOOR.h,
    hingeEnd: -1,
    style: "walnut",
    trim: m.walnut,
    label: { open: "Open the front door", close: "Close the front door" },
  });

  // east wall: bedroom window
  const bedWin = { from: -3.0, to: -1.6, bottom: 0.8, top: 2.25 };
  W("z", xe, OUTER.z0, -0.54, T, L0, C1, m.paintWarm, m.exterior, [bedWin], { aoPos: false, skirtNeg: sk });
  W("z", xe, -0.54, OUTER.z1, T, L0, C1, m.paintWhite, m.exterior, [], { aoPos: false, skirtNeg: sk });
  windowUnit(b, { axis: "z", at: xe, t: T, inside: -1, ...bedWin, sill: m.lightWood });

  // west wall: outside the studio it is exterior; along the studio it is a skin over the studio's wall
  W("z", xw, OUTER.z0, -ROOM.half - ROOM.wall, tw, L0, C1, m.exterior, m.paintWhite, [], { aoNeg: false });
  W("z", xw, -ROOM.half - ROOM.wall, -1.2, tw, L0, C1, m.exterior, m.paintWhite, [], { aoNeg: false });
  W(
    "z",
    xw,
    -1.2,
    OUTER.z1,
    tw,
    L0,
    C1,
    m.exterior,
    m.paintWarm,
    [{ from: STUDIO_DOOR.z - STUDIO_DOOR.w / 2, to: STUDIO_DOOR.z + STUDIO_DOOR.w / 2, bottom: 0, top: STUDIO_DOOR.h }],
    {
      aoNeg: false,
      skirtPos: sk,
    },
  );
  // the studio side of that skin is hidden inside the studio wall; dress the house side of the doorway
  for (const u of [STUDIO_DOOR.z - STUDIO_DOOR.w / 2 - 0.07, STUDIO_DOOR.z + STUDIO_DOOR.w / 2]) {
    b.span(xw + tw / 2, 0, u, xw + tw / 2 + 0.018, STUDIO_DOOR.h + 0.07, u + 0.07, m.painted, { cast: false });
  }
  b.span(
    xw + tw / 2,
    STUDIO_DOOR.h,
    STUDIO_DOOR.z - STUDIO_DOOR.w / 2 - 0.07,
    xw + tw / 2 + 0.018,
    STUDIO_DOOR.h + 0.07,
    STUDIO_DOOR.z + STUDIO_DOOR.w / 2 + 0.07,
    m.painted,
    { cast: false },
  );
  // studio walls for collisions (the studio's own meshes live in objects/Room.ts)
  const sh = ROOM.half;
  b.nav.box(-sh - ROOM.wall, -sh - ROOM.wall, sh + ROOM.wall, -sh, 0, ROOM.height, true);
  b.nav.box(-sh - ROOM.wall, sh, sh + ROOM.wall, sh + ROOM.wall, 0, ROOM.height, true);
  b.nav.box(-sh - ROOM.wall, -sh, -sh, sh, 0, ROOM.height, true);
  b.nav.box(sh, -sh, sh + ROOM.wall, STUDIO_DOOR.z - STUDIO_DOOR.w / 2, 0, ROOM.height, true);
  b.nav.box(sh, STUDIO_DOOR.z + STUDIO_DOOR.w / 2, sh + ROOM.wall, sh, 0, ROOM.height, true);

  // partitions
  W("z", 6.66, HOUSE.z0, -1.2, t, L0, C1, m.paintWhite, m.bathWall, [], {});
  const bathDoor = { from: DOORS.bath.x - DOORS.bath.w / 2, to: DOORS.bath.x + DOORS.bath.w / 2, bottom: 0, top: DOOR_H };
  W("x", DOORS.bath.z, 6.6, 9.06, t, L0, C1, m.bathWall, m.paintWarm, [bathDoor], { skirtPos: sk });
  W("z", 9.06, HOUSE.z0, -1.2, t, L0, C1, m.bathWall, m.paintWarm, [], { skirtPos: sk });
  W("z", 9.06, -1.2, -0.48, t, L0, C1, m.paintWarm, m.paintWarm, [], { skirtNeg: sk, skirtPos: sk });
  const bedDoor = { from: DOORS.bed.x - DOORS.bed.w / 2, to: DOORS.bed.x + DOORS.bed.w / 2, bottom: 0, top: DOOR_H };
  W("x", DOORS.bed.z, 9.0, HOUSE.x1, t, L0, C1, m.paintWarm, m.paintWhite, [bedDoor], { skirtNeg: sk, skirtPos: sk });
  // the hall side of the stair
  W("z", 10.85, -0.48, STAIR.flight1, 0.1, L0, C1, m.paintWhite, m.paintWhite, [], { skirtNeg: sk, aoPos: false });

  const bath = doorway(b, { name: "bath-door", axis: "x", at: DOORS.bath.z, t, c: DOORS.bath.x, w: DOORS.bath.w, y: 0, hingeEnd: -1, style: "panel" });
  const bed = doorway(b, {
    name: "bed-door",
    axis: "x",
    at: DOORS.bed.z,
    t,
    c: DOORS.bed.x,
    w: DOORS.bed.w,
    y: 0,
    hingeEnd: 1,
    style: "walnut",
    trim: m.walnut,
  });
  // the cupboard under the stairs, in the face of flight B
  const cupboard = doorway(b, {
    name: "cupboard-door",
    axis: "x",
    at: STAIR.flight1 + 0.012,
    t: 0.024,
    c: 11.37,
    w: 0.66,
    y: 0,
    h: 1.9,
    hingeEnd: -1,
    style: "cupboard",
    locked: "Just a vacuum cleaner and a box of old cables in here.",
    label: { open: "Look in the cupboard", close: "Close the cupboard" },
  });
  doors.push(frontDoor, bath, bed, cupboard);
  buildStairs(b, 0);
  b.end();

  // ======================================================================= first floor
  b.begin("first-shell");
  // the slab between the floors, with the stairwell left open
  const sx0 = STAIR.B0;
  const slab = (y0: number, y1: number, mat: Material, inset = 0) => {
    b.span(OUTER.x0 + 0.02 + inset, y0, OUTER.z0 + inset, sx0, y1, OUTER.z1 - inset, mat);
    b.span(sx0, y0, OUTER.z0 + inset, OUTER.x1 - inset, y1, STAIR.landing0, mat);
    b.span(sx0, y0, STAIR.flight1, OUTER.x1 - inset, y1, OUTER.z1 - inset, mat);
    if (OUTER.x1 - inset - STAIR.A1 > 1e-3) b.span(STAIR.A1, y0, STAIR.landing0, OUTER.x1 - inset, y1, STAIR.flight1, mat);
  };
  slab(C1, L1 - 0.02, m.ceiling);
  slab(L1 - 0.02, L1, m.oak, T);
  // a slim cornice line on the facade at the floor level
  b.span(OUTER.x0 - 0.04, L1 - 0.08, OUTER.z0 - 0.06, OUTER.x1 + 0.06, L1 + 0.02, OUTER.z0 + 0.02, m.concrete);
  b.span(OUTER.x0 - 0.04, L1 - 0.08, OUTER.z1 - 0.02, OUTER.x1 + 0.06, L1 + 0.02, OUTER.z1 + 0.06, m.concrete);
  b.span(OUTER.x1 - 0.02, L1 - 0.08, OUTER.z0, OUTER.x1 + 0.06, L1 + 0.02, OUTER.z1, m.concrete);
  b.span(OUTER.x0 - 0.04, L1 - 0.08, OUTER.z0, OUTER.x0 + 0.04, L1 + 0.02, OUTER.z1, m.concrete);
  b.nav.floor(6.66, STAIR.landing0, STAIR.B0, HOUSE.z1, L1);
  b.nav.floor(STAIR.B0, STAIR.flight1, HOUSE.x1, HOUSE.z1, L1);

  const loungeWin = { from: 7.3, to: 9.7, bottom: L1 + 0.45, top: L1 + 2.35 };
  const landingWin = { from: 12.15, to: 12.85, bottom: L1 + 1.0, top: L1 + 2.3 };
  const guestWin = { from: 3.6, to: 5.4, bottom: L1 + 0.8, top: L1 + 2.2 };
  W("x", xs, OUTER.x0 + 0.02, 6.66, T, L1, C2, m.paintWhite, m.exterior, [guestWin], { aoPos: false, aoNeg: false });
  W("x", xs, 6.66, OUTER.x1, T, L1, C2, m.paintWhite, m.exterior, [loungeWin, landingWin], { aoPos: false, skirtNeg: sk });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...guestWin, glass: m.frosted, sill: null });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...loungeWin, mullions: 3, sill: m.lightWood });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...landingWin, sill: m.lightWood });
  const northA = { from: 4.0, to: 5.2, bottom: L1 + 0.9, top: L1 + 2.2 };
  const northB = { from: 10.2, to: 11.4, bottom: L1 + 0.9, top: L1 + 2.2 };
  W("x", xn, OUTER.x0 + 0.02, OUTER.x1, T, L1, C2, m.exterior, m.paintWhite, [northA, northB], { aoNeg: false, aoPos: false });
  windowUnit(b, { axis: "x", at: xn, t: T, inside: 1, ...northA, glass: m.frosted, sill: null });
  windowUnit(b, { axis: "x", at: xn, t: T, inside: 1, ...northB, glass: m.frosted, sill: null });
  const eastWin = { from: -3.0, to: -1.8, bottom: L1 + 0.9, top: L1 + 2.2 };
  W("z", xe, OUTER.z0, -0.54, T, L1, C2, m.paintWhite, m.exterior, [eastWin], { aoPos: false, aoNeg: false });
  W("z", xe, -0.54, OUTER.z1, T, L1, C2, m.paintWhite, m.exterior, [], { aoPos: false });
  windowUnit(b, { axis: "z", at: xe, t: T, inside: -1, ...eastWin, glass: m.frosted, sill: null });
  W("z", xw, OUTER.z0, OUTER.z1, tw, L1, C2, m.exterior, m.paintWhite, [], { aoNeg: false, aoPos: false });
  // lounge partitions with the two private rooms behind them
  const guestDoor = { from: 0.05, to: 0.9, bottom: L1, top: L1 + DOOR_H };
  W("z", 6.66, -0.54, HOUSE.z1, t, L1, C2, m.paintWhite, m.paintNavy, [guestDoor], { aoNeg: false, skirtPos: sk });
  W("z", 6.66, HOUSE.z0, -0.54, t, L1, C2, m.paintWhite, m.paintWhite, [], { aoNeg: false, aoPos: false });
  const studyDoor = { from: 7.4, to: 8.25, bottom: L1, top: L1 + DOOR_H };
  W("x", -0.54, 6.6, HOUSE.x1, t, L1, C2, m.paintWhite, m.paintWhite, [studyDoor], { aoNeg: false, skirtPos: sk });
  const guest = doorway(b, {
    name: "guest-door",
    axis: "z",
    at: 6.66,
    t,
    c: 0.475,
    w: 0.85,
    y: L1,
    hingeEnd: -1,
    style: "panel",
    locked: "The guest room is locked. The rooftop isn't, though.",
    label: { open: "Guest room", close: "Guest room" },
  });
  const study = doorway(b, {
    name: "study-door",
    axis: "x",
    at: -0.54,
    t,
    c: 7.825,
    w: 0.85,
    y: L1,
    hingeEnd: 1,
    style: "panel",
    locked: "Locked. That's where the unfinished side projects live.",
    label: { open: "Storeroom", close: "Storeroom" },
  });
  doors.push(guest, study);
  // stairwell edge: glass balustrades over flight B and along the landing
  glassBalustrade(b, STAIR.B0 - 0.02, STAIR.landing0, L1, STAIR.flight1, L1);
  b.nav.box(STAIR.B0 - 0.05, STAIR.landing0, STAIR.B0 + 0.01, STAIR.flight1, L1, L1 + 1.0, true);
  glassBalustrade(b, STAIR.B0 + 0.02, STAIR.landing0, L1 + 1.7, STAIR.flight0, L1 + 1.7);
  glassBalustrade(b, STAIR.B0 + 0.02, STAIR.flight0, L1 + 1.7, STAIR.flight1, L2);
  b.nav.box(STAIR.B0 - 0.01, STAIR.landing0, STAIR.B0 + 0.05, STAIR.flight1, L1 + 1.7, L2 + 1.0, true);
  buildStairs(b, 1);
  b.end();

  // ======================================================================= roof
  b.begin("roof-shell");
  slab(C2, L2 - 0.02, m.ceiling);
  // the roof deck inside the parapets, around the stair tower
  b.span(HOUSE.x0, L2 - 0.02, HOUSE.z0, MUMTY.x0, L2, HOUSE.z1, m.pavers);
  b.span(MUMTY.x0, L2 - 0.02, HOUSE.z0, HOUSE.x1, L2, MUMTY.z0, m.pavers);
  b.span(STAIR.B0, L2 - 0.02, STAIR.flight1, HOUSE.x1, L2, HOUSE.z1, m.oak);
  b.nav.floor(HOUSE.x0, HOUSE.z0, MUMTY.x0, HOUSE.z1, L2);
  b.nav.floor(MUMTY.x0, HOUSE.z0, HOUSE.x1, MUMTY.z0, L2);
  b.nav.floor(STAIR.B0, STAIR.flight1, HOUSE.x1, HOUSE.z1, L2);
  // cornice at the roof line
  b.span(OUTER.x0 - 0.04, L2 - 0.1, OUTER.z0 - 0.06, OUTER.x1 + 0.06, L2, OUTER.z0 + 0.02, m.concrete);
  b.span(OUTER.x0 - 0.04, L2 - 0.1, OUTER.z1 - 0.02, OUTER.x1 + 0.06, L2, OUTER.z1 + 0.06, m.concrete);
  b.span(OUTER.x1 - 0.02, L2 - 0.1, OUTER.z0, OUTER.x1 + 0.06, L2, OUTER.z1, m.concrete);
  b.span(OUTER.x0 - 0.04, L2 - 0.1, OUTER.z0, OUTER.x0 + 0.04, L2, OUTER.z1, m.concrete);

  // parapets with a concrete coping
  const P = L2 + PARAPET;
  const coping = (axis: Axis, at: number, from: number, to: number) => {
    if (axis === "x") b.span(from, P, at - 0.15, to, P + 0.06, at + 0.15, m.concrete);
    else b.span(at - 0.15, P, from, at + 0.15, P + 0.06, to, m.concrete);
  };
  W("x", xn, OUTER.x0 + 0.02, OUTER.x1, T, L2, P, m.exterior, m.exterior, [], { aoNeg: false, aoTop: false });
  coping("x", xn, OUTER.x0 - 0.02, OUTER.x1 + 0.02);
  W("x", xs, OUTER.x0 + 0.02, MUMTY.x0, T, L2, P, m.exterior, m.exterior, [], { aoPos: false, aoTop: false });
  coping("x", xs, OUTER.x0 - 0.02, MUMTY.x0);
  W("z", xe, OUTER.z0, MUMTY.z0, T, L2, P, m.exterior, m.exterior, [], { aoPos: false, aoTop: false });
  coping("z", xe, OUTER.z0, MUMTY.z0);
  W("z", xw, OUTER.z0, OUTER.z1, tw, L2, P, m.exterior, m.exterior, [], { aoNeg: false, aoTop: false });
  coping("z", xw, OUTER.z0 - 0.02, OUTER.z1 + 0.02);
  // the parapet's top is a hand-height ledge, so the visitor can lean on it but not climb over
  b.nav.box(OUTER.x0, OUTER.z0, OUTER.x1, OUTER.z0 + T, L2, L2 + 3, true);
  b.nav.box(OUTER.x0, OUTER.z1 - T, MUMTY.x0, OUTER.z1, L2, L2 + 3, true);
  b.nav.box(OUTER.x1 - T, OUTER.z0, OUTER.x1, MUMTY.z0, L2, L2 + 3, true);
  b.nav.box(OUTER.x0, OUTER.z0, OUTER.x0 + 0.2, OUTER.z1, L2, L2 + 3, true);

  // ---- stair tower ("mumty") with the rooftop door
  const MT = MUMTY.top;
  const roofDoor = { from: ROOF_DOOR.z - ROOF_DOOR.w / 2, to: ROOF_DOOR.z + ROOF_DOOR.w / 2, bottom: L2, top: L2 + DOOR_H };
  const towerWin = { from: 11.9, to: 12.6, bottom: L2 + 1.25, top: L2 + 2.05 };
  W("z", ROOF_DOOR.x, MUMTY.z0, MUMTY.z1, T, L2, MT, m.exterior, m.paintWhite, [roofDoor], { skirtPos: sk });
  W("x", MUMTY.z0 + T / 2, MUMTY.x0, MUMTY.x1, T, L2, MT, m.exterior, m.paintWhite, [], {});
  W("z", xe, MUMTY.z0, MUMTY.z1, T, L2, MT, m.paintWhite, m.exterior, [], { aoPos: false, skirtNeg: sk });
  W("x", xs, MUMTY.x0, MUMTY.x1, T, L2, MT, m.paintWhite, m.exterior, [towerWin], { aoPos: false, skirtNeg: sk });
  windowUnit(b, { axis: "x", at: xs, t: T, inside: -1, ...towerWin, sill: m.lightWood, chajja: false });
  // tower roof slab with a little parapet lip
  b.span(MUMTY.x0, MT, MUMTY.z0, MUMTY.x1, MT + 0.2, MUMTY.z1, m.ceiling);
  b.span(MUMTY.x0 - 0.03, MT + 0.2, MUMTY.z0 - 0.03, MUMTY.x1 + 0.03, MT + 0.42, MUMTY.z0 + 0.12, m.exterior);
  b.span(MUMTY.x0 - 0.03, MT + 0.2, MUMTY.z1 - 0.12, MUMTY.x1 + 0.03, MT + 0.42, MUMTY.z1 + 0.03, m.exterior);
  b.span(MUMTY.x0 - 0.03, MT + 0.2, MUMTY.z0, MUMTY.x0 + 0.12, MT + 0.42, MUMTY.z1, m.exterior);
  b.span(MUMTY.x1 - 0.12, MT + 0.2, MUMTY.z0, MUMTY.x1 + 0.03, MT + 0.42, MUMTY.z1, m.exterior);
  // canopy over the rooftop door
  b.span(MUMTY.x0 - 0.7, L2 + DOOR_H + 0.25, ROOF_DOOR.z - 0.75, MUMTY.x0, L2 + DOOR_H + 0.33, ROOF_DOOR.z + 0.75, m.concrete);
  // railing over the drop above flight A at the top landing
  b.span(STAIR.A0, L2, STAIR.flight1 - 0.04, STAIR.A1, L2 + 0.06, STAIR.flight1, m.blackMetal);
  for (let i = 0; i <= 4; i++) b.box(0.025, 0.95, 0.025, m.blackMetal, STAIR.A0 + 0.05 + i * 0.22, L2 + 0.48, STAIR.flight1 - 0.02, { cast: false });
  b.cyl(0.026, 0.026, STAIR.A1 - STAIR.A0, m.walnut, (STAIR.A0 + STAIR.A1) / 2, L2 + 0.97, STAIR.flight1 - 0.02, { rotZ: Math.PI / 2, cast: false });
  b.nav.box(STAIR.A0, STAIR.flight1 - 0.06, STAIR.A1, STAIR.flight1, L2, L2 + 1.0, true);
  const roof = doorway(b, {
    name: "roof-door",
    axis: "z",
    at: ROOF_DOOR.x,
    t: T,
    c: ROOF_DOOR.z,
    w: ROOF_DOOR.w,
    y: L2,
    hingeEnd: 1,
    style: "steel",
    label: { open: "Open the rooftop door", close: "Close the rooftop door" },
  });
  doors.push(roof);
  b.end();

  // ======================================================================= studio annex outside
  b.begin("annex");
  const ax0 = -ROOM.half - ROOM.wall;
  const ax1 = ROOM.half + ROOM.wall;
  const top = ROOM.height + 0.12;
  const clad = 0.04;
  b.span(ax0 - clad, GROUND_Y - 0.1, ax0 - clad, ax1 - 0.15, top + 0.5, ax0, m.exterior);
  b.span(ax0 - clad, GROUND_Y - 0.1, ax1, ax1 - 0.15, top + 0.5, ax1 + clad, m.exterior);
  b.span(ax0 - clad, GROUND_Y - 0.1, ax0, ax0, top + 0.5, ax1, m.exterior);
  // plinth band
  b.span(ax0 - clad - 0.02, GROUND_Y - 0.1, ax0 - clad - 0.02, ax1 - 0.17, 0.1, ax0 - clad, m.exteriorAccent);
  b.span(ax0 - clad - 0.02, GROUND_Y - 0.1, ax1 + clad, ax1 - 0.17, 0.1, ax1 + clad + 0.02, m.exteriorAccent);
  b.span(ax0 - clad - 0.02, GROUND_Y - 0.1, ax0 - clad, ax0 - clad, 0.1, ax1 + clad, m.exteriorAccent);
  // flat roof with pavers and a low parapet
  b.span(ax0, top, ax0, ax1 - 0.17, top + 0.08, ax1, m.pavers);
  b.span(ax0, top + 0.08, ax0, ax1 - 0.17, top + 0.5, ax0 + 0.15, m.exterior);
  b.span(ax0, top + 0.08, ax1 - 0.15, ax1 - 0.17, top + 0.5, ax1, m.exterior);
  b.span(ax0, top + 0.08, ax0, ax0 + 0.15, top + 0.5, ax1, m.exterior);
  // the studio window seen from outside
  b.span(ax0 - clad - 0.03, 1.13, 0.2, ax0 - clad, 2.43, 1.6, m.painted);
  b.span(ax0 - clad - 0.031, 1.18, 0.25, ax0 - clad - 0.01, 2.38, 1.55, m.blackGlass, { cast: false });
  // rain pipes at the corners of the house
  for (const [x, z] of [
    [OUTER.x0 + 0.1, OUTER.z0 - 0.06],
    [OUTER.x1 + 0.06, OUTER.z0 + 0.1],
    [OUTER.x1 + 0.06, OUTER.z1 - 0.1],
    [OUTER.x0 + 0.1, OUTER.z1 + 0.06],
  ]) {
    b.cyl(0.045, 0.045, L2 - GROUND_Y, m.potWhite, x, (L2 + GROUND_Y) / 2, z, { seg: 12 });
  }
  b.end();

  return { doors, named: { front: frontDoor, bath, bed, roof, cupboard, guest, study } };
}

export { CEILING };
