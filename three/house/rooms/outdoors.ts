import {
  BoxGeometry,
  BufferGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../core/math";
import { plant } from "../furniture";
import { FRONT_DOOR, GROUND_Y, OUTER, PLOT } from "../layout";
import type { RoomContext } from "../types";

/**
 * Everything outside: the front porch and garden inside a boundary wall,
 * the street, the neighbours' houses with their water tanks, trees, the
 * Margalla Hills on the horizon, kites and a few birds.
 */

const G = GROUND_Y;

function paint(g: BufferGeometry, hex: string) {
  const c = new Color(hex);
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute("color", new BufferAttribute(arr, 3));
  return g;
}

function boxGeo(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const g = new BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** A tree crown: a lumpy icosphere, displaced deterministically. */
function crownGeometry(seed: number) {
  const g = new IcosahedronGeometry(1, 2);
  const pos = g.getAttribute("position");
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 4.1 + seed) * Math.sin(v.y * 3.7 + seed * 2) * Math.sin(v.z * 4.3 + seed * 3);
    const k = 1 + n * 0.22 + Math.sin(v.x * 9 + v.z * 7) * 0.05;
    v.multiplyScalar(k);
    v.y *= 0.82;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export interface OutdoorParts {
  /** Recentres the distant scenery (hills) on the camera. */
  update(dt: number, time: number): void;
}

export function buildOutdoors(ctx: RoomContext): OutdoorParts {
  const { b } = ctx;
  const m = b.m;
  const rand = mulberry32(2024);

  // ====================================================================== the plot
  b.begin("garden");
  // lawn inside the plot, and a wider ground plane around it
  b.mesh(new PlaneGeometry(PLOT.x1 - PLOT.x0, PLOT.z1 - PLOT.z0), m.grass, (PLOT.x0 + PLOT.x1) / 2, G, (PLOT.z0 + PLOT.z1) / 2, {
    rotX: -Math.PI / 2,
    cast: false,
  });
  b.nav.floor(PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z1, G);

  // front porch with two steps, a canopy, a lamp and the house number
  const px0 = FRONT_DOOR.x - 1.0;
  const px1 = FRONT_DOOR.x + 1.0;
  const pz0 = OUTER.z1;
  const pz1 = OUTER.z1 + 1.15;
  b.span(px0, G, pz0, px1, 0, pz1, m.concrete);
  b.span(px0, -0.02, pz0, px1, 0.0, pz1, m.porcelain);
  b.span(px0 + 0.2, G, pz1, px1 - 0.2, -0.1, pz1 + 0.3, m.concrete);
  b.span(px0 + 0.2, G, pz1 + 0.3, px1 - 0.2, -0.2, pz1 + 0.6, m.concrete);
  b.nav.floor(px0, pz0, px1, pz1, 0);
  b.nav.ramp(px0 + 0.2, pz1, px1 - 0.2, pz1 + 0.6, "z", pz1, pz1 + 0.6, 0, G);
  b.span(px0 - 0.1, 2.55, pz0, px1 + 0.1, 2.67, pz1 + 0.2, m.concrete);
  b.rbox(0.12, 0.22, 0.1, 0.02, m.blackMetal, FRONT_DOOR.x + 0.75, 1.95, pz0 + 0.06);
  b.box(0.08, 0.15, 0.01, ctx.glow, FRONT_DOOR.x + 0.75, 1.95, pz0 + 0.112, { cast: false, receive: false });
  b.box(0.28, 0.2, 0.02, m.brass, FRONT_DOOR.x - 0.78, 1.65, pz0 + 0.01);
  plant(b, { x: px0 + 0.25, y: 0, z: pz0 + 0.3 }, "snake", m.potCharcoal, 1.1, 81);
  plant(b, { x: px1 - 0.25, y: 0, z: pz0 + 0.3 }, "palm", m.terracotta, 1.0, 82);

  // path of concrete slabs to the gate
  for (let z = pz1 + 0.75; z < PLOT.z1 - 0.2; z += 0.75) {
    b.span(FRONT_DOOR.x - 0.6, G - 0.01, z, FRONT_DOOR.x + 0.6, G + 0.025, z + 0.65, m.concrete, { cast: false });
  }
  // flower beds along the facade
  for (const [x0, x1] of [
    [3.0, 8.5],
    [11.0, 13.0],
  ]) {
    b.span(x0, G, OUTER.z1 + 0.05, x1, G + 0.18, OUTER.z1 + 0.85, m.concrete, { collide: true });
    b.span(x0 + 0.05, G + 0.15, OUTER.z1 + 0.1, x1 - 0.05, G + 0.17, OUTER.z1 + 0.8, m.soil, { cast: false });
    for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.55) plant(b, { x, y: G + 0.15, z: OUTER.z1 + 0.45 }, "bush", m.soil, 0.6, Math.round(x * 10), rand() > 0.5);
  }
  // garden lamps along the path
  for (const z of [7.5, 10.5]) {
    for (const s of [-1, 1]) {
      const x = FRONT_DOOR.x + s * 0.95;
      b.cyl(0.035, 0.045, 0.75, m.blackMetal, x, G + 0.375, z, { seg: 10 });
      b.box(0.12, 0.16, 0.12, m.frosted, x, G + 0.83, z, { cast: false });
      b.box(0.15, 0.03, 0.15, m.blackMetal, x, G + 0.925, z);
    }
  }
  // a garden bench under a tree
  b.push(-1.2, G, 7.4, 0.5);
  b.rbox(1.4, 0.05, 0.45, 0.01, m.lightWood, 0, 0.45, 0);
  b.rbox(1.4, 0.4, 0.04, 0.01, m.lightWood, 0, 0.75, -0.2, { rotX: -0.12 });
  for (const sx of [-0.6, 0.6]) b.box(0.05, 0.45, 0.4, m.blackMetal, sx, 0.225, 0);
  b.pop();
  b.collide(-2.0, 6.9, -0.4, 7.9, G, G + 0.9);
  b.blob(-1.2, 7.4, 1.4, 0.45, G, 0.5, 0.5);

  // boundary wall with a coping, and a sliding gate in line with the path
  const bw = 0.22;
  const bh = 2.0;
  const gate0 = FRONT_DOOR.x - 1.6;
  const gate1 = FRONT_DOOR.x + 1.6;
  const wall = (axis: "x" | "z", at: number, from: number, to: number) => {
    b.wall({ axis, at, from, to, thickness: bw, y0: G, y1: G + bh, neg: m.exteriorAccent, pos: m.exteriorAccent, aoTop: false });
    if (axis === "x") b.span(from - 0.03, G + bh, at - 0.15, to + 0.03, G + bh + 0.06, at + 0.15, m.concrete);
    else b.span(at - 0.15, G + bh, from - 0.03, at + 0.15, G + bh + 0.06, to + 0.03, m.concrete);
  };
  wall("x", PLOT.z0 - bw / 2, PLOT.x0 - bw, PLOT.x1 + bw);
  wall("x", PLOT.z1 + bw / 2, PLOT.x0 - bw, gate0);
  wall("x", PLOT.z1 + bw / 2, gate1, PLOT.x1 + bw);
  wall("z", PLOT.x0 - bw / 2, PLOT.z0, PLOT.z1);
  wall("z", PLOT.x1 + bw / 2, PLOT.z0, PLOT.z1);
  for (const x of [gate0, gate1]) b.span(x - 0.2, G, PLOT.z1 - 0.05, x + 0.2, G + bh + 0.35, PLOT.z1 + bw + 0.05, m.exterior);
  const gz = PLOT.z1 + bw / 2;
  b.span(gate0 + 0.2, G + 0.08, gz - 0.02, gate1 - 0.2, G + 0.12, gz + 0.02, m.blackMetal);
  b.span(gate0 + 0.2, G + 1.75, gz - 0.02, gate1 - 0.2, G + 1.8, gz + 0.02, m.blackMetal);
  for (let x = gate0 + 0.3; x < gate1 - 0.2; x += 0.13) b.box(0.025, 1.7, 0.025, m.blackMetal, x, G + 0.95, gz, { cast: true });
  b.nav.box(gate0, gz - 0.1, gate1, gz + 0.1, G, G + 2.4, true);
  // hedges inside the boundary
  b.end();

  // ====================================================================== trees (instanced)
  const crown = crownGeometry(3.1);
  const trunk = new CylinderGeometry(0.12, 0.2, 1, 8);
  trunk.translate(0, 0.5, 0);
  const leafMat = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, flatShading: false });
  ctx.disposables.push(crown, trunk, leafMat);
  type Tree = { x: number; z: number; h: number; r: number; y: number; shadow: boolean };
  const trees: Tree[] = [
    { x: -5.5, z: -7.5, h: 3.2, r: 2.6, y: G, shadow: true },
    { x: -6.2, z: 7.0, h: 3.6, r: 2.9, y: G, shadow: true },
    { x: 16.4, z: -7.6, h: 3.0, r: 2.4, y: G, shadow: true },
    { x: 16.2, z: 8.6, h: 3.4, r: 2.7, y: G, shadow: true },
    { x: 1.8, z: 9.6, h: 2.6, r: 1.9, y: G, shadow: true },
    { x: 16.8, z: 0.6, h: 2.8, r: 2.0, y: G, shadow: true },
  ];
  for (const t of trees) b.nav.box(t.x - 0.2, t.z - 0.2, t.x + 0.2, t.z + 0.2, t.y, t.y + 3);
  // street trees and trees in the neighbours' gardens
  for (let i = 0; i < 26; i++) {
    const x = -50 + i * 5.2 + rand() * 2;
    trees.push({ x, z: 13.0 + rand() * 0.5, h: 2.4 + rand() * 1.4, r: 1.6 + rand() * 0.8, y: G, shadow: false });
    trees.push({ x: x + 2.5, z: 19.8 + rand() * 0.5, h: 2.4 + rand() * 1.4, r: 1.6 + rand() * 0.8, y: G, shadow: false });
  }
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2;
    const d = 25 + rand() * 60;
    const x = 5 + Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (z > 11 && z < 21) continue;
    trees.push({ x, z, h: 2.5 + rand() * 2.5, r: 1.8 + rand() * 1.6, y: G, shadow: false });
  }
  // hedges: small crowns in a row along the boundary wall
  const hedges: Tree[] = [];
  for (let x = PLOT.x0 + 0.7; x < PLOT.x1 - 0.5; x += 0.9) hedges.push({ x, z: PLOT.z0 + 0.6, h: 0.1, r: 0.6, y: G, shadow: true });
  for (let z = PLOT.z0 + 1.5; z < PLOT.z1 - 0.6; z += 0.9) {
    hedges.push({ x: PLOT.x0 + 0.6, z, h: 0.1, r: 0.6, y: G, shadow: true });
    hedges.push({ x: PLOT.x1 - 0.6, z, h: 0.1, r: 0.6, y: G, shadow: true });
  }
  for (let x = PLOT.x0 + 0.7; x < PLOT.x1 - 0.5; x += 0.9)
    if (x < FRONT_DOOR.x - 2 || x > FRONT_DOOR.x + 2) hedges.push({ x, z: PLOT.z1 - 0.6, h: 0.1, r: 0.6, y: G, shadow: true });
  b.nav.box(PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z0 + 1.1, G, G + 1);
  b.nav.box(PLOT.x0, PLOT.z0, PLOT.x0 + 1.1, PLOT.z1, G, G + 1);
  b.nav.box(PLOT.x1 - 1.1, PLOT.z0, PLOT.x1, PLOT.z1, G, G + 1);
  b.nav.box(PLOT.x0, PLOT.z1 - 1.1, FRONT_DOOR.x - 1.9, PLOT.z1, G, G + 1);
  b.nav.box(FRONT_DOOR.x + 1.9, PLOT.z1 - 1.1, PLOT.x1, PLOT.z1, G, G + 1);

  const all = [...trees, ...hedges];
  const crowns = new InstancedMesh(crown, leafMat, all.length);
  const trunks = new InstancedMesh(trunk, m.bark, trees.length);
  const mat = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const greens = ["#4f7a35", "#5b8a3c", "#3f6a2e", "#6b8f3e", "#4b7f45"].map((c) => new Color(c));
  all.forEach((t, i) => {
    const hedge = i >= trees.length;
    q.setFromAxisAngle(new Vector3(0, 1, 0), rand() * Math.PI * 2);
    p.set(t.x, t.y + t.h + t.r * (hedge ? 0.35 : 0.55), t.z);
    s.set(t.r, t.r * (hedge ? 0.85 : 0.9 + rand() * 0.2), t.r);
    mat.compose(p, q, s);
    crowns.setMatrixAt(i, mat);
    const c = greens[Math.floor(rand() * greens.length)].clone().multiplyScalar(0.85 + rand() * 0.3);
    crowns.setColorAt(i, c);
    if (!hedge) {
      p.set(t.x, t.y, t.z);
      s.set(1 + t.r * 0.08, t.h + t.r * 0.3, 1 + t.r * 0.08);
      mat.compose(p, q, s);
      trunks.setMatrixAt(i, mat);
    }
  });
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.computeBoundingSphere();
  trunks.computeBoundingSphere();
  // only the garden's own trees fall inside the shadow camera; the rest just receive
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  trunks.castShadow = true;
  b.root.add(crowns, trunks);

  // ====================================================================== street, cars, neighbours
  b.begin("neighbourhood");
  b.mesh(new PlaneGeometry(600, 600), m.grass, 5, G - 0.04, 0, { rotX: -Math.PI / 2, cast: false, receive: false, keepUV: false });
  b.mesh(new PlaneGeometry(200, 7.2), m.asphalt, 5, G - 0.01, 16.4, { rotX: -Math.PI / 2, cast: false });
  b.mesh(new PlaneGeometry(200, 7.2), m.asphalt, 5, G - 0.01, -15.4, { rotX: -Math.PI / 2, cast: false });
  b.mesh(new PlaneGeometry(7.2, 140), m.asphalt, -14.5, G - 0.012, 0, { rotX: -Math.PI / 2, cast: false });
  b.mesh(new PlaneGeometry(7.2, 140), m.asphalt, 24.5, G - 0.012, 0, { rotX: -Math.PI / 2, cast: false });
  // pavements
  for (const z of [12.4, 20.4]) b.span(-95, G - 0.02, z - 0.6, 105, G + 0.1, z, m.concrete, { cast: false });
  // street lamps
  for (let x = -40; x < 60; x += 16) {
    b.cyl(0.06, 0.08, 6, m.blackMetal, x, G + 3, 13.0, { seg: 8, cast: false });
    b.box(0.08, 0.08, 1.2, m.blackMetal, x, G + 5.95, 13.55, { cast: false });
    b.box(0.25, 0.08, 0.4, m.frosted, x, G + 5.88, 14.05, { cast: false });
  }
  b.end();

  // cars parked along the street
  const carGeos: BufferGeometry[] = [];
  const glassGeos: BufferGeometry[] = [];
  const wheelGeos: BufferGeometry[] = [];
  const carColors = ["#f1f1ee", "#2b3a55", "#9a1f24", "#b9bcc0", "#1b1c1e"];
  for (let i = 0; i < 5; i++) {
    const cx = -18 + i * 9.5 + rand() * 2;
    const cz = i % 2 ? 14.2 : 18.6;
    const rot = i % 2 ? 0 : Math.PI;
    const g = new Group();
    g.position.set(cx, G, cz);
    g.rotation.y = rot;
    g.updateMatrix();
    const body = boxGeo(-2.1, 0.3, -0.85, 2.1, 0.95, 0.85).applyMatrix4(g.matrix);
    const cabin = boxGeo(-1.2, 0.95, -0.78, 1.0, 1.45, 0.78).applyMatrix4(g.matrix);
    carGeos.push(paint(body, carColors[i]), paint(cabin, carColors[i]));
    glassGeos.push(boxGeo(-1.15, 1.0, -0.8, 0.95, 1.4, 0.8).applyMatrix4(g.matrix), boxGeo(-1.22, 1.0, -0.72, 1.02, 1.4, 0.72).applyMatrix4(g.matrix));
    for (const wx of [-1.35, 1.35]) {
      for (const wz of [-0.82, 0.82]) {
        const w = new CylinderGeometry(0.33, 0.33, 0.22, 16);
        w.rotateX(Math.PI / 2);
        w.translate(wx, 0.33, wz);
        wheelGeos.push(w.applyMatrix4(g.matrix));
      }
    }
  }
  const cars = new Mesh(mergeGeometries(carGeos), new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.5 }));
  const carGlass = new Mesh(mergeGeometries(glassGeos), m.blackGlass);
  const wheels = new Mesh(mergeGeometries(wheelGeos), m.rubber);
  [...carGeos, ...glassGeos, ...wheelGeos].forEach((g) => g.dispose());
  ctx.disposables.push(cars.material as MeshStandardMaterial);
  for (const mesh of [cars, carGlass, wheels]) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    b.root.add(mesh);
  }

  // neighbours: two and three storey houses with parapets, sunshades and water tanks
  const walls: BufferGeometry[] = [];
  const windows: BufferGeometry[] = [];
  const tanks: BufferGeometry[] = [];
  const palette = ["#efe6d6", "#f4efe6", "#e6dccb", "#d9cdb8", "#f0e3c4", "#e3d5c3", "#cfd3d6", "#ead7c2"];
  const plots: Array<[number, number]> = [];
  for (let x = -40; x <= 52; x += 15) {
    plots.push([x, 31], [x, -30]);
    if (x < -10 || x > 20) plots.push([x, 2]);
  }
  for (let x = -40; x <= 52; x += 15) plots.push([x, 52], [x, -48]);
  for (const [cx, cz] of plots) {
    const w = 9 + rand() * 4;
    const d = 9 + rand() * 4;
    const floors = 2 + (rand() > 0.55 ? 1 : 0);
    const h = floors * 3.3;
    const col = palette[Math.floor(rand() * palette.length)];
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    walls.push(paint(boxGeo(x0, G, z0, x1, G + h, z1), col));
    // parapet and cornice
    walls.push(paint(boxGeo(x0, G + h, z0, x1, G + h + 0.9, z0 + 0.2), col), paint(boxGeo(x0, G + h, z1 - 0.2, x1, G + h + 0.9, z1), col));
    walls.push(paint(boxGeo(x0, G + h, z0, x0 + 0.2, G + h + 0.9, z1), col), paint(boxGeo(x1 - 0.2, G + h, z0, x1, G + h + 0.9, z1), col));
    for (let f = 1; f <= floors; f++) walls.push(paint(boxGeo(x0 - 0.08, G + f * 3.3 - 0.12, z0 - 0.08, x1 + 0.08, G + f * 3.3, z1 + 0.08), "#c9c1b2"));
    // stair tower and tank
    const mx = x0 + 1.5 + rand() * (w - 4);
    const mz = z0 + 1.5 + rand() * (d - 4);
    walls.push(paint(boxGeo(mx, G + h, mz, mx + 2.4, G + h + 2.6, mz + 3), col));
    const tank = new CylinderGeometry(0.6, 0.6, 1.1, 16);
    tank.translate(mx + 1.2, G + h + 3.15, mz + 1.5);
    tanks.push(tank);
    // windows with sunshades on every face
    for (let f = 0; f < floors; f++) {
      const y0 = G + f * 3.3 + 1.0;
      const y1 = y0 + 1.3;
      for (let k = 0; k < 3; k++) {
        const u = (k + 0.5) / 3;
        if (rand() > 0.8) continue;
        const wx = x0 + w * u;
        const wz = z0 + d * u;
        windows.push(boxGeo(wx - 0.6, y0, z0 - 0.03, wx + 0.6, y1, z0 + 0.01), boxGeo(wx - 0.6, y0, z1 - 0.01, wx + 0.6, y1, z1 + 0.03));
        windows.push(boxGeo(x0 - 0.03, y0, wz - 0.6, x0 + 0.01, y1, wz + 0.6), boxGeo(x1 - 0.01, y0, wz - 0.6, x1 + 0.03, y1, wz + 0.6));
        walls.push(
          paint(boxGeo(wx - 0.8, y1 + 0.1, z1, wx + 0.8, y1 + 0.18, z1 + 0.45), "#bdb5a7"),
          paint(boxGeo(wx - 0.8, y1 + 0.1, z0 - 0.45, wx + 0.8, y1 + 0.18, z0), "#bdb5a7"),
        );
      }
    }
    // a boundary wall around each plot
    const bx0 = cx - 7;
    const bx1 = cx + 7;
    const bz0 = cz - 9.5;
    const bz1 = cz + 9.5;
    walls.push(
      paint(boxGeo(bx0, G, bz0, bx1, G + 1.9, bz0 + 0.2), "#d6ccbb"),
      paint(boxGeo(bx0, G, bz1 - 0.2, bx1, G + 1.9, bz1), "#d6ccbb"),
      paint(boxGeo(bx0, G, bz0, bx0 + 0.2, G + 1.9, bz1), "#d6ccbb"),
      paint(boxGeo(bx1 - 0.2, G, bz0, bx1, G + 1.9, bz1), "#d6ccbb"),
    );
  }
  const neighbour = new Mesh(mergeGeometries(walls), m.neighbour);
  const neighbourGlass = new Mesh(mergeGeometries(windows), m.blackGlass);
  const neighbourTanks = new Mesh(mergeGeometries(tanks), m.plasticBlack);
  [...walls, ...windows, ...tanks].forEach((g) => g.dispose());
  for (const mesh of [neighbour, neighbourGlass, neighbourTanks]) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    b.root.add(mesh);
  }

  // ====================================================================== the hills on the horizon
  const seg = 160;
  const radius = 330;
  const hillPos: number[] = [];
  const hillIdx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    // the Margalla range rises to the north; low rolling land elsewhere
    const north = Math.max(0, -Math.sin(a));
    const n = Math.sin(a * 7 + 1.3) * 0.5 + Math.sin(a * 17 + 0.4) * 0.25 + Math.sin(a * 37) * 0.1;
    const h = 18 + north * 55 + n * (12 + north * 18);
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    hillPos.push(x, G - 2, z, x * 1.02, G + Math.max(6, h), z * 1.02);
    if (i < seg) {
      const k = i * 2;
      hillIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const hillGeo = new BufferGeometry();
  hillGeo.setAttribute("position", new Float32BufferAttribute(hillPos, 3));
  hillGeo.setIndex(hillIdx);
  hillGeo.computeVertexNormals();
  const hillMat = new MeshBasicMaterial({ color: "#7d97a0", side: DoubleSide, fog: true });
  const hills = new Mesh(hillGeo, hillMat);
  hills.frustumCulled = false;
  ctx.disposables.push(hillGeo, hillMat);
  b.root.add(hills);

  // ====================================================================== kites and birds
  const kiteGroup = new Group();
  const kiteColors = [
    ["#e53950", "#ffd23f"],
    ["#2d8cff", "#ffffff"],
    ["#3dd17a", "#ff8a3d"],
  ];
  const kites: Array<{ g: Group; base: Vector3; phase: number }> = [];
  const kiteMats: Array<{ dispose(): void }> = [];
  const anchors = [new Vector3(-22, 9.5, 32), new Vector3(36, 9.5, -26), new Vector3(48, 6.8, 33)];
  const tops = [new Vector3(-12, 30, 48), new Vector3(30, 36, -48), new Vector3(66, 27, 40)];
  tops.forEach((top, i) => {
    const g = new Group();
    const [c1, c2] = kiteColors[i];
    const geo = new BufferGeometry();
    // a diamond "patang" in two colours, slightly bowed
    geo.setAttribute("position", new Float32BufferAttribute([0, 0.55, 0, -0.45, 0, 0.06, 0, -0.5, 0, 0, 0.55, 0, 0, -0.5, 0, 0.45, 0, 0.06], 3));
    const cA = new Color(c1);
    const cB = new Color(c2);
    geo.setAttribute(
      "color",
      new Float32BufferAttribute([...cA.toArray(), ...cA.toArray(), ...cA.toArray(), ...cB.toArray(), ...cB.toArray(), ...cB.toArray()], 3),
    );
    geo.computeVertexNormals();
    const kmat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: true });
    kiteMats.push(geo, kmat);
    const kite = new Mesh(geo, kmat);
    kite.scale.setScalar(1.6);
    g.add(kite);
    const tail = new Mesh(new PlaneGeometry(0.12, 0.9), kmat);
    tail.position.y = -1.4;
    g.add(tail);
    kiteMats.push(tail.geometry);
    g.position.copy(top);
    g.lookAt(anchors[i]);
    kiteGroup.add(g);
    kites.push({ g, base: top.clone(), phase: i * 2.1 });
    // the string, sagging down to a neighbour's roof
    const pts: number[] = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const v = new Vector3().lerpVectors(top, anchors[i], t);
      v.y -= Math.sin(t * Math.PI) * 3.5;
      pts.push(v.x, v.y, v.z);
    }
    const lg = new BufferGeometry();
    lg.setAttribute("position", new Float32BufferAttribute(pts, 3));
    const lm = new LineBasicMaterial({ color: "#f4f4f4", transparent: true, opacity: 0.55, fog: true });
    kiteMats.push(lg, lm);
    kiteGroup.add(new Line(lg, lm));
  });
  ctx.disposables.push(...kiteMats);
  b.root.add(kiteGroup);

  const birdGeo = new BufferGeometry();
  birdGeo.setAttribute("position", new Float32BufferAttribute([0, 0, 0.18, -0.42, 0.06, -0.08, 0, 0, -0.08, 0, 0, 0.18, 0, 0, -0.08, 0.42, 0.06, -0.08], 3));
  birdGeo.computeVertexNormals();
  const birdMat = new MeshBasicMaterial({ color: "#2a2d33", side: DoubleSide, fog: true });
  const flock = new InstancedMesh(birdGeo, birdMat, 9);
  flock.frustumCulled = false;
  ctx.disposables.push(birdGeo, birdMat);
  b.root.add(flock);
  const birdSeeds = Array.from({ length: 9 }, (_, i) => ({
    r: 34 + (i % 3) * 3 + rand() * 4,
    h: 26 + rand() * 6,
    phase: i * 0.16 + rand() * 0.1,
    flap: rand() * 6,
  }));

  return {
    update(_dt, t) {
      for (const k of kites) {
        k.g.position.set(
          k.base.x + Math.sin(t * 0.5 + k.phase) * 1.6,
          k.base.y + Math.sin(t * 0.8 + k.phase) * 0.9,
          k.base.z + Math.cos(t * 0.4 + k.phase) * 1.2,
        );
        k.g.rotation.z = Math.sin(t * 1.3 + k.phase) * 0.25;
      }
      birdSeeds.forEach((bs, i) => {
        const a = t * 0.12 + bs.phase;
        p.set(5 + Math.cos(a) * bs.r, bs.h + Math.sin(t * 0.7 + i) * 0.8, Math.sin(a) * bs.r);
        q.setFromAxisAngle(new Vector3(0, 1, 0), -a);
        const flap = 0.55 + 0.45 * Math.sin(t * 9 + bs.flap);
        s.set(1.6, 1.6 * flap * 2 - 0.6, 1.6);
        mat.compose(p, q, s);
        flock.setMatrixAt(i, mat);
      });
      flock.instanceMatrix.needsUpdate = true;
    },
  };
}
