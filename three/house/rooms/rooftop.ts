import {
  Box3,
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { coffeeTable, plant, rug, sofa, vessel } from "../furniture";
import { HOUSE, LEVELS, MUMTY, PARAPET, ROOF_DOOR } from "../layout";
import { kilim, solarCells } from "../textures";
import type { RoomContext } from "../types";

/**
 * The roof: a teak pergola over an outdoor sofa, a charpai with chai, a
 * row of solar panels, washing drying in the breeze, planters along the
 * parapet, and a water tank on the stair tower.
 */

const R = LEVELS[2];

export function buildRooftop(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("rooftop");

  // ---- pergola: posts, beams and slats that throw striped shadows
  const px0 = 2.85;
  const px1 = 6.55;
  const pz0 = 1.55;
  const pz1 = 4.0;
  const ph = 2.55;
  for (const x of [px0, px1]) for (const z of [pz0, pz1]) b.box(0.11, ph, 0.11, m.lightWood, x, R + ph / 2, z, { collide: true });
  for (const z of [pz0, pz1]) b.box(px1 - px0 + 0.4, 0.18, 0.08, m.lightWood, (px0 + px1) / 2, R + ph - 0.09, z);
  for (let x = px0 + 0.12; x < px1; x += 0.27) b.box(0.05, 0.12, pz1 - pz0 + 0.5, m.lightWood, x, R + ph + 0.06, (pz0 + pz1) / 2);
  for (const x of [px0, px1]) for (const z of [pz0, pz1]) b.blob(x, z, 0.12, 0.12, R, 0.4);

  // outdoor sofa (an L along the parapets), table and rug
  const rugTex = kilim(95, ["#c4693e", "#e9dcc4", "#f4ead8", "#3f6463"]);
  ctx.disposables.push(rugTex);
  rug(b, rugTex, 4.55, R, 2.6, 2.6, 1.7);
  sofa(
    b,
    { x: 4.6, y: R, z: 3.72, rot: Math.PI },
    { w: 2.3, d: 0.82, fabric: m.outdoorFabric, legs: m.lightWood, cushions: [m.cushionClay, m.cushionMustard, m.cushionNavy] },
  );
  sofa(b, { x: 3.05, y: R, z: 2.3, rot: Math.PI / 2 }, { w: 1.45, d: 0.82, fabric: m.outdoorFabric, legs: m.lightWood, cushions: [m.cushionMustard] });
  coffeeTable(b, { x: 4.6, y: R, z: 2.55 }, 1.1, 0.62);
  vessel(
    b,
    4.35,
    R + 0.42,
    2.55,
    [
      [0, 0],
      [0.05, 0],
      [0.065, 0.12],
      [0.04, 0.22],
      [0.045, 0.25],
    ],
    m.terracotta,
  );
  for (const x of [4.75, 4.9])
    vessel(
      b,
      x,
      R + 0.42,
      2.62,
      [
        [0, 0],
        [0.03, 0],
        [0.035, 0.07],
        [0.038, 0.075],
      ],
      m.ceramic,
    );

  // string lights in a zigzag under the slats
  const wire: Vector3[] = [];
  const bulbGeos: BufferGeometry[] = [];
  const spans = 6;
  for (let i = 0; i < spans; i++) {
    const x0 = px0 + ((px1 - px0) * i) / spans;
    const x1 = px0 + ((px1 - px0) * (i + 1)) / spans;
    const za = i % 2 ? pz1 : pz0;
    const zb = i % 2 ? pz0 : pz1;
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const sag = Math.sin(t * Math.PI) * 0.28;
      const p = new Vector3(x0 + (x1 - x0) * t, R + ph - 0.16 - sag, za + (zb - za) * t);
      if (k > 0 || i === 0) wire.push(p);
      if (k > 0 && k < 8) {
        const g = new SphereGeometry(0.035, 10, 8);
        g.scale(1, 1.3, 1);
        g.translate(p.x, p.y - 0.06, p.z);
        bulbGeos.push(g);
      }
    }
  }
  b.mesh(new TubeGeometry(new CatmullRomCurve3(wire), 240, 0.004, 4), m.plasticBlack, 0, 0, 0, { cast: false });
  const bulbs = new Mesh(mergeGeometries(bulbGeos), ctx.glow);
  bulbGeos.forEach((g) => g.dispose());
  bulbs.castShadow = false;
  bulbs.receiveShadow = false;
  b.add(bulbs);
  b.keep(bulbs);
  let lightsOn = true;
  ctx.interact.push({
    id: "string-lights",
    box: new Box3(new Vector3(px0, R + ph - 0.6, pz0), new Vector3(px1, R + ph + 0.15, pz1)),
    label: () => (lightsOn ? "Switch off the string lights" : "Switch on the string lights"),
    act: () => {
      lightsOn = !lightsOn;
      bulbs.material = lightsOn ? ctx.glow : ctx.glowOff;
    },
  });

  // ---- charpai with a tray of chai
  b.push(8.35, R, 2.55, 0.28);
  const legPts = [
    new Vector2(0.03, 0),
    new Vector2(0.045, 0.06),
    new Vector2(0.03, 0.14),
    new Vector2(0.05, 0.24),
    new Vector2(0.03, 0.34),
    new Vector2(0.035, 0.42),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.mesh(new LatheGeometry(legPts, 14), m.walnut, sx * 0.92, 0, sz * 0.44);
  for (const sz of [-1, 1]) b.mesh(new CylinderGeometry(0.03, 0.03, 1.9, 10), m.walnut, 0, 0.4, sz * 0.44, { rotZ: Math.PI / 2 });
  for (const sx of [-1, 1]) b.mesh(new CylinderGeometry(0.03, 0.03, 0.92, 10), m.walnut, sx * 0.92, 0.4, 0, { rotX: Math.PI / 2 });
  b.mesh(new PlaneGeometry(1.8, 0.84), m.rope, 0, 0.41, 0, { rotX: -Math.PI / 2 });
  // tray, teapot, cups and rusks
  b.rbox(0.45, 0.025, 0.32, 0.01, m.brass, 0.35, 0.43, 0.05);
  vessel(
    b,
    0.25,
    0.445,
    0.05,
    [
      [0, 0],
      [0.07, 0],
      [0.09, 0.06],
      [0.07, 0.12],
      [0.03, 0.14],
      [0.012, 0.17],
    ],
    m.ceramic,
  );
  b.mesh(new TorusGeometry(0.045, 0.008, 6, 16, Math.PI), m.ceramic, 0.33, 0.52, 0.05, { rotZ: -Math.PI / 2 });
  for (const z of [-0.06, 0.12])
    vessel(
      b,
      0.48,
      0.445,
      z,
      [
        [0, 0],
        [0.025, 0],
        [0.035, 0.07],
        [0.037, 0.075],
      ],
      m.ceramic,
    );
  for (let i = 0; i < 3; i++) b.box(0.06, 0.014, 0.025, m.tinted, 0.43 + i * 0.012, 0.452 + i * 0.014, 0.0, { color: "#c98a46", rotY: i * 0.3 });
  b.pop();
  b.collide(7.35, 1.95, 9.35, 3.15, R, R + 0.5);
  b.blob(8.35, 2.55, 1.9, 0.9, R, 0.5, 0.28);
  ctx.interact.push({
    id: "charpai",
    box: new Box3(new Vector3(7.5, R + 0.3, 2.0), new Vector3(9.2, R + 0.65, 3.1)),
    label: () => "Have some chai",
    act: () => "Doodh patti, extra strong. Best enjoyed with this view.",
  });

  // ---- solar array along the north parapet, tilted south
  const solar = solarCells();
  const solarMat = new MeshStandardMaterial({ map: solar, roughness: 0.25, metalness: 0.4 });
  ctx.disposables.push(solar, solarMat);
  const tilt = 0.44;
  const len = 1.7;
  const zFront = -2.72;
  const yFront = R + 0.42;
  const zc = zFront - (len / 2) * Math.cos(tilt);
  const yc = yFront + (len / 2) * Math.sin(tilt);
  const zBack = zFront - len * Math.cos(tilt);
  for (let i = 0; i < 6; i++) {
    const x = 3.45 + i * 1.12;
    b.box(1.05, 0.04, len, m.aluminium, x, yc, zc, { rotX: tilt });
    b.mesh(new PlaneGeometry(1.03, len - 0.02), solarMat, x, yc + 0.021 * Math.cos(tilt), zc + 0.021 * Math.sin(tilt), {
      rotX: -Math.PI / 2 + tilt,
      cast: false,
      keepUV: true,
    });
  }
  for (const x of [2.85, 4.0, 5.1, 6.25, 7.35, 8.5, 9.6]) {
    b.box(0.04, 0.42, 0.04, m.aluminium, x + 0.05, R + 0.21, zFront - 0.05);
    b.box(0.04, yFront - R + len * Math.sin(tilt), 0.04, m.aluminium, x + 0.05, (R + yFront + len * Math.sin(tilt)) / 2, zBack + 0.08);
    b.box(0.04, 0.04, zFront - zBack, m.aluminium, x + 0.05, R + 0.05, (zFront + zBack) / 2);
  }
  b.collide(2.85, zBack - 0.05, 10.2, zFront + 0.05, R, R + 1.3);
  b.blob(6.5, (zFront + zBack) / 2, 7.0, 1.6, R, 0.35);
  ctx.interact.push({
    id: "solar",
    box: new Box3(new Vector3(2.9, R + 0.3, zBack), new Vector3(10.2, R + 1.25, zFront)),
    label: () => "Solar panels",
    act: () => "3.8 kW of rooftop solar. AQ Solar Solutions was one of my client projects.",
  });
  // inverter on the stair tower
  b.rbox(0.42, 0.55, 0.16, 0.02, m.plasticWhite, 11.9, R + 1.45, MUMTY.z0 - 0.08);
  b.box(0.12, 0.04, 0.002, m.tinted, 11.9, R + 1.55, MUMTY.z0 - 0.161, { color: "#3dd17a", cast: false });
  b.cyl(0.016, 0.016, 1.2, m.plasticWhite, 11.75, R + 0.6, MUMTY.z0 - 0.05, { seg: 8 });

  // ---- washing line between two posts, clothes moving in the breeze
  const lx0 = 7.0;
  const lx1 = 10.35;
  const lz = -1.05;
  const lh = R + 1.95;
  for (const x of [lx0, lx1]) {
    b.cyl(0.025, 0.03, 1.95, m.blackMetal, x, R + 0.975, lz, { seg: 10, collide: true });
    b.box(0.03, 0.03, 0.5, m.blackMetal, x, lh, lz);
  }
  b.mesh(new CylinderGeometry(0.003, 0.003, lx1 - lx0, 4), m.plasticWhite, (lx0 + lx1) / 2, lh - 0.005, lz, { rotZ: Math.PI / 2, cast: false });
  const clothColors = ["#e9e4da", "#3f6463", "#d2a043", "#33456d", "#bb6a4b", "#f3ece0"];
  const clothes: Group[] = [];
  const clothMats = clothColors.map((c) => new MeshStandardMaterial({ color: c, roughness: 0.95, side: DoubleSide, map: m.linen.map }));
  ctx.disposables.push(...clothMats);
  for (let i = 0; i < 6; i++) {
    const g = new Group();
    const w = 0.42 + (i % 3) * 0.08;
    const h = 0.55 + (i % 2) * 0.25;
    const cloth = new Mesh(new PlaneGeometry(w, h, 1, 4), clothMats[i]);
    cloth.position.y = -h / 2;
    // the shadow map is static; a moving cloth would leave a stale shadow
    cloth.castShadow = false;
    cloth.receiveShadow = true;
    g.add(cloth);
    for (const s of [-1, 1]) {
      const peg = new Mesh(new CylinderGeometry(0.006, 0.006, 0.05, 5), m.tinted);
      peg.position.set((s * w) / 2.6, 0, 0);
      g.add(peg);
    }
    g.position.set(lx0 + 0.35 + i * 0.55, lh - 0.01, lz);
    g.userData.phase = i * 1.7;
    b.add(g);
    b.keep(g);
    clothes.push(g);
  }
  b.collide(lx0, lz - 0.12, lx1, lz + 0.12, R + 1.1, R + 2.0);
  ctx.updates.push((_dt, t) => {
    for (const g of clothes) {
      const p = g.userData.phase as number;
      g.rotation.x = Math.sin(t * 1.4 + p) * 0.1 + Math.sin(t * 2.9 + p * 2) * 0.04 + 0.05;
      g.rotation.z = Math.sin(t * 0.9 + p) * 0.025;
    }
  });

  // ---- planters and pots along the parapets
  const pz = HOUSE.z1 - 0.22;
  b.span(6.9, R, pz - 0.2, 10.55, R + 0.45, pz + 0.22, m.concrete, { collide: true });
  b.span(6.95, R + 0.42, pz - 0.15, 10.5, R + 0.44, pz + 0.17, m.soil, { cast: false });
  for (let i = 0; i < 7; i++) plant(b, { x: 7.2 + i * 0.52, y: R + 0.4, z: pz }, "bush", m.soil, 0.75, 40 + i, i % 2 === 0);
  const pots: Array<[number, number, "palm" | "fig" | "bush" | "snake", number]> = [
    [2.95, 0.7, "palm", 1.3],
    [2.95, -0.6, "bush", 1.0],
    [2.95, -1.75, "fig", 1.1],
    [10.35, 0.55, "snake", 1.0],
    [6.9, 1.2, "bush", 0.9],
    [10.4, 2.5, "palm", 1.1],
  ];
  pots.forEach(([x, z, kind, s], i) => plant(b, { x, y: R, z }, kind, i % 2 ? m.terracotta : m.potCharcoal, s, 60 + i, kind === "bush"));

  // ---- by the stair tower: door mat, a wall lamp, a satellite dish, the AC unit, a ladder
  b.box(0.6, 0.012, 0.9, m.tinted, MUMTY.x0 - 0.35, R + 0.006, ROOF_DOOR.z, { color: "#6b5a46", cast: false });
  b.rbox(0.12, 0.2, 0.08, 0.02, m.blackMetal, MUMTY.x0 - 0.04, R + 2.45, ROOF_DOOR.z - 0.75);
  b.box(0.012, 0.14, 0.06, ctx.glow, MUMTY.x0 - 0.085, R + 2.44, ROOF_DOOR.z - 0.75, { cast: false, receive: false });
  b.push(12.3, R, -3.5, -0.6);
  b.cyl(0.03, 0.03, 0.9, m.plasticWhite, 0, 0.45, 0, { seg: 10 });
  b.box(0.4, 0.04, 0.4, m.concrete, 0, 0.02, 0);
  const dishPts: Vector2[] = [];
  for (let i = 0; i <= 10; i++) dishPts.push(new Vector2((i / 10) * 0.42, ((i / 10) * 0.42) ** 2 * 0.9));
  b.mesh(new LatheGeometry(dishPts, 28), m.plasticWhite, 0, 1.0, 0.08, { rotX: 1.0 });
  b.cyl(0.008, 0.008, 0.5, m.plasticBlack, 0, 1.12, 0.3, { rotX: 1.1, seg: 6 });
  b.pop();
  b.collide(12.0, -3.8, 12.6, -3.2, R, R + 1.4);
  b.rbox(0.82, 0.62, 0.32, 0.02, m.plasticWhite, 11.4, R + 0.36, -1.0, { collide: true });
  // the fan faces away from the wall
  b.cyl(0.24, 0.24, 0.01, m.plasticBlack, 11.25, R + 0.36, -1.165, { rotX: Math.PI / 2, seg: 28, cast: false });
  for (const r of [0.08, 0.15, 0.22]) b.mesh(new TorusGeometry(r, 0.006, 4, 28), m.blackMetal, 11.25, R + 0.36, -1.17, { cast: false });
  b.blob(11.4, -1.0, 0.8, 0.32, R, 0.45);
  for (const z of [0.35, 0.85]) b.cyl(0.015, 0.015, MUMTY.top + 0.5 - R, m.blackMetal, MUMTY.x0 - 0.06, (R + MUMTY.top + 0.5) / 2, z, { seg: 8 });
  for (let y = R + 0.3; y < MUMTY.top + 0.45; y += 0.3) b.cyl(0.012, 0.012, 0.5, m.blackMetal, MUMTY.x0 - 0.06, y, 0.6, { rotX: Math.PI / 2, seg: 6 });
  b.collide(MUMTY.x0 - 0.12, 0.3, MUMTY.x0, 0.9, R, R + 3);

  // ---- water tank on the stair tower roof
  const tankY = MUMTY.top + 0.2;
  b.cyl(0.62, 0.62, 1.15, m.plasticBlack, 12.1, tankY + 0.575 + 0.12, 1.7, { seg: 32 });
  for (const y of [0.25, 0.5, 0.75, 1.0]) b.mesh(new TorusGeometry(0.625, 0.02, 6, 32), m.plasticBlack, 12.1, tankY + 0.12 + y, 1.7, { rotX: Math.PI / 2 });
  b.cyl(0.25, 0.25, 0.06, m.plasticBlack, 12.1, tankY + 1.3, 1.7, { seg: 24 });
  b.span(11.5, tankY, 1.1, 12.7, tankY + 0.12, 2.3, m.concrete);
  b.cyl(0.03, 0.03, 0.8, m.potWhite, 12.75, tankY + 0.3, 1.7, { rotZ: 0.9, seg: 8 });

  // "lean on the parapet and look out"
  ctx.interact.push({
    id: "view",
    box: new Box3(new Vector3(7.0, R + 0.8, HOUSE.z1 - 0.05), new Vector3(10.6, R + PARAPET + 0.2, HOUSE.z1 + 0.25)),
    label: () => "Lean on the parapet",
    act: () => "Kites over the neighbourhood and the Margalla Hills on the horizon. Breathe in.",
  });
  b.end();
}
