import {
  Box3,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  LatheGeometry,
  type Material,
  type Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { projects } from "@/content/portfolio";
import { createRisingParticles } from "../../objects/Atmosphere";
import { createCanvas, roundRect } from "../../core/textures";
import { Door } from "../Door";
import {
  armchair,
  artMaterial,
  barStool,
  books,
  ceilingLight,
  coffeeTable,
  curtains,
  diningChair,
  floorLamp,
  framed,
  pendant,
  plant,
  rug,
  sideTable,
  sofa,
  tableLamp,
  vessel,
} from "../furniture";
import { CEILING, FRONT_DOOR, HOUSE, STAIR } from "../layout";
import { abstractArt, kilim, plainRug } from "../textures";
import type { RoomContext } from "../types";

/**
 * Ground floor interiors: the living and dining room, the kitchen, the
 * bathroom, the bedroom and the hall at the foot of the stairs.
 */

const C = CEILING;

/** A lamp whose bulb can be switched on and off. */
function switchable(ctx: RoomContext, id: string, bulb: Mesh, label: string) {
  ctx.b.keep(bulb);
  let on = true;
  const box = new Box3().setFromObject(bulb).expandByScalar(0.22);
  ctx.interact.push({
    id,
    box,
    label: () => (on ? `Switch off the ${label}` : `Switch on the ${label}`),
    act: () => {
      on = !on;
      bulb.material = on ? ctx.glow : ctx.glowOff;
    },
  });
}

function shade(color = "#efe6d6") {
  return new MeshStandardMaterial({ color, roughness: 0.9, side: DoubleSide, emissive: "#ffcf96", emissiveIntensity: 0.18 });
}

// ======================================================================= living & dining

function living(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("living");
  const lampShade = shade();
  ctx.disposables.push(lampShade);

  // ---- media wall: oak slats on a dark backing, a floating walnut console, the TV
  const wz = HOUSE.z1;
  b.span(6.15, 0, wz - 0.012, 8.45, 2.7, wz, m.cabinetNavy, { cast: false });
  for (let x = 6.18; x < 8.43; x += 0.07) b.span(x, 0.02, wz - 0.036, x + 0.04, 2.68, wz - 0.012, m.lightWood, { cast: false });
  b.rbox(2.0, 0.36, 0.42, 0.01, m.walnut, 7.3, 0.5, wz - 0.25, { collide: true });
  b.span(6.32, 0.33, wz - 0.47, 8.28, 0.335, wz - 0.04, m.blackMetal, { cast: false });
  for (const x of [6.8, 7.8]) b.span(x - 0.002, 0.34, wz - 0.462, x + 0.002, 0.66, wz - 0.458, m.blackMetal, { cast: false });
  b.collide(6.3, wz - 0.47, 8.3, wz, 0, 0.7);
  b.blob(7.3, wz - 0.25, 2.0, 0.42, 0, 0.4);
  // TV with a screen that can show the projects
  b.rbox(1.46, 0.84, 0.035, 0.006, m.plasticBlack, 7.3, 1.55, wz - 0.06);
  const tvCanvas = createCanvas(1024, 576);
  const tvTex = new CanvasTexture(tvCanvas.canvas);
  tvTex.colorSpace = SRGBColorSpace;
  const tvOn = new MeshBasicMaterial({ map: tvTex, toneMapped: false });
  ctx.disposables.push(tvTex, tvOn);
  const screen = b.mesh(new PlaneGeometry(1.42, 0.8), m.screenOff, 7.3, 1.55, wz - 0.079, { rotY: Math.PI, cast: false, keepUV: true });
  b.keep(screen);
  // decor on the console
  vessel(
    b,
    6.55,
    0.68,
    wz - 0.25,
    [
      [0, 0],
      [0.06, 0.005],
      [0.075, 0.08],
      [0.05, 0.2],
      [0.035, 0.28],
      [0.04, 0.3],
    ],
    m.terracotta,
  );
  b.push(8.0, 0.68, wz - 0.25, 0.2);
  books(b, -0.2, 0.15, 0, 0, 0.2, 31, 0.24);
  b.pop();
  plant(b, { x: 8.15, y: 0.68, z: wz - 0.25 }, "herb", m.potWhite, 1.3, 5);

  const tv = { on: false, index: 0, timer: 0, images: [] as Array<HTMLImageElement | null> };
  const draw = () => {
    const { ctx: g } = tvCanvas;
    const p = projects[tv.index % projects.length];
    const img = tv.images[tv.index % projects.length];
    g.fillStyle = "#0b1220";
    g.fillRect(0, 0, 1024, 576);
    if (img) {
      const s = 1024 / img.naturalWidth;
      g.drawImage(img, 0, 0, img.naturalWidth, Math.min(img.naturalHeight, 576 / s), 0, 0, 1024, Math.min(576, img.naturalHeight * s));
    }
    const grad = g.createLinearGradient(0, 330, 0, 576);
    grad.addColorStop(0, "rgba(4,12,22,0)");
    grad.addColorStop(1, "rgba(4,12,22,0.92)");
    g.fillStyle = grad;
    g.fillRect(0, 330, 1024, 246);
    g.fillStyle = "#49b3ff";
    g.font = `600 22px ${ctx.fonts.mono}`;
    g.fillText(`PROJECT ${String((tv.index % projects.length) + 1).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}`, 48, 470);
    g.fillStyle = "#ffffff";
    g.font = `700 52px ${ctx.fonts.sans}`;
    g.fillText(p.title, 48, 525);
    g.fillStyle = "rgba(234,241,252,0.7)";
    g.font = `500 24px ${ctx.fonts.sans}`;
    g.fillText(p.subtitle, 48, 556);
    tvTex.needsUpdate = true;
  };
  projects.forEach((p, i) => {
    tv.images[i] = null;
    ctx.loadTexture(p.image, (_t, image) => {
      tv.images[i] = image;
      if (tv.on && tv.index % projects.length === i) draw();
    });
  });
  ctx.updates.push((dt) => {
    if (!tv.on) return;
    tv.timer += dt;
    if (tv.timer > 4.5) {
      tv.timer = 0;
      tv.index++;
      draw();
    }
  });
  ctx.interact.push({
    id: "tv",
    box: new Box3(new Vector3(6.55, 1.1, wz - 0.12), new Vector3(8.05, 2.0, wz - 0.02)),
    label: () => (tv.on ? "Turn off the TV" : "Turn on the TV · project reel"),
    act: () => {
      tv.on = !tv.on;
      screen.material = tv.on ? tvOn : m.screenOff;
      if (tv.on) {
        tv.timer = 0;
        draw();
      }
      return tv.on ? "Now showing: my recent projects" : null;
    },
  });

  // ---- seating
  const rugTex = kilim(91);
  ctx.disposables.push(rugTex);
  rug(b, rugTex, 7.25, 0, 2.85, 3.0, 2.15);
  sofa(b, { x: 7.3, z: 1.95 }, { w: 2.4, d: 0.94, fabric: m.sofaWarm, cushions: [m.cushionMustard, m.cushionNavy, m.cushionClay] });
  coffeeTable(b, { x: 7.3, z: 3.0 }, 1.15, 0.62);
  vessel(
    b,
    7.0,
    0.42,
    3.0,
    [
      [0, 0],
      [0.12, 0.01],
      [0.15, 0.05],
      [0.16, 0.07],
    ],
    m.ceramicDark,
  );
  b.push(7.55, 0.42, 3.05, 0.3);
  b.box(0.3, 0.03, 0.22, m.tinted, 0, 0.015, 0, { color: "#2f3f63" });
  b.box(0.27, 0.025, 0.2, m.tinted, 0, 0.042, 0, { color: "#e6dcc8" });
  b.pop();
  armchair(b, { x: 5.55, z: 2.75, rot: Math.PI / 2 - 0.45 }, m.sofaTeal);
  sideTable(b, { x: 8.85, z: 1.85 });
  tableLamp(b, { x: 8.85, y: 0.565, z: 1.85 }, lampShade, ctx.glow);
  floorLamp(b, { x: 5.75, z: 1.65 }, lampShade, ctx.glow);
  plant(b, { x: 8.75, z: 3.85 }, "fig", m.potWhite, 1.05, 2);
  plant(b, { x: 3.05, z: 3.85 }, "snake", m.potCharcoal, 1.1, 3);
  curtains(b, "x", HOUSE.z1 + 0.1, -1, 3.5, 5.6, 0, 2.35);

  // ---- sideboard and a large print on the west wall
  b.span(2.62, 0.12, 2.05, 3.07, 0.8, 3.75, m.walnut, { collide: true });
  b.span(2.66, 0, 2.1, 3.03, 0.12, 3.7, m.blackMetal);
  for (const z of [2.47, 2.9, 3.33]) b.span(3.07, 0.2, z - 0.004, 3.075, 0.72, z + 0.004, m.blackMetal, { cast: false });
  b.blob(2.84, 2.9, 0.45, 1.7, 0, 0.5);
  const art1 = artMaterial(abstractArt(4, ["#efe6d6", "#c4693e", "#2f3f63", "#d9a85b"]));
  ctx.disposables.push(art1);
  framed(b, { x: 2.6, y: 1.7, z: 2.9, rot: Math.PI / 2 }, 1.0, 1.25, art1, m.walnut);
  vessel(
    b,
    2.85,
    0.8,
    2.3,
    [
      [0, 0],
      [0.05, 0],
      [0.06, 0.12],
      [0.03, 0.3],
      [0.025, 0.36],
    ],
    m.ceramic,
  );
  // eucalyptus stems in the vase
  for (let i = 0; i < 5; i++) b.cyl(0.003, 0.003, 0.45, m.leafSolid, 2.85 + (i - 2) * 0.015, 1.35, 2.3, { rotZ: (i - 2) * 0.12, seg: 4, cast: false });
  b.push(2.85, 0.8, 3.45, Math.PI / 2);
  books(b, -0.2, 0.2, 0, 0, 0.22, 12, 0.22);
  b.pop();

  // ---- dining: table for six under three pendants
  const dx = 4.65;
  const dz = -0.08;
  b.rbox(1.8, 0.045, 0.92, 0.012, m.lightWood, dx, 0.74, dz);
  for (const sx of [-1, 1]) {
    b.span(dx + sx * 0.82 - 0.03, 0, dz - 0.36, dx + sx * 0.82 + 0.03, 0.72, dz - 0.3, m.lightWood);
    b.span(dx + sx * 0.82 - 0.03, 0, dz + 0.3, dx + sx * 0.82 + 0.03, 0.72, dz + 0.36, m.lightWood);
    b.span(dx + sx * 0.82 - 0.025, 0.68, dz - 0.36, dx + sx * 0.82 + 0.025, 0.72, dz + 0.36, m.lightWood);
  }
  b.collide(dx - 0.9, dz - 0.46, dx + 0.9, dz + 0.46, 0, 0.77);
  b.blob(dx, dz, 1.8, 0.92, 0, 0.55);
  for (const x of [-0.55, 0, 0.55]) {
    diningChair(b, { x: dx + x, z: dz - 0.68 }, m.walnut, m.linen);
    diningChair(b, { x: dx + x, z: dz + 0.68, rot: Math.PI }, m.walnut, m.linen);
  }
  b.collide(dx - 0.85, dz - 0.95, dx + 0.85, dz - 0.45, 0, 0.5);
  b.collide(dx - 0.85, dz + 0.45, dx + 0.85, dz + 0.95, 0, 0.5);
  // table setting
  vessel(
    b,
    dx,
    0.765,
    dz,
    [
      [0, 0],
      [0.16, 0.005],
      [0.2, 0.05],
      [0.21, 0.07],
    ],
    m.ceramic,
  );
  for (const [x, c] of [
    [-0.06, "#e2a83b"],
    [0.05, "#c94a32"],
    [0.0, "#7fae4a"],
    [0.07, "#e2a83b"],
  ] as Array<[number, string]>) {
    b.sphere(0.04, m.tinted, dx + x, 0.81 + (x === 0 ? 0.04 : 0), dz + x * 0.6, { color: c, seg: 12 });
  }
  for (const x of [-0.55, 0.55]) {
    for (const s of [-1, 1]) b.cyl(0.13, 0.12, 0.012, m.ceramic, dx + x, 0.768, dz + s * 0.28, { seg: 24 });
  }
  const pendantShade = new MeshStandardMaterial({ color: "#1f2328", roughness: 0.4, metalness: 0.6, side: DoubleSide });
  ctx.disposables.push(pendantShade);
  for (const x of [-0.6, 0, 0.6]) pendant(b, dx + x, C, dz, 1.15, pendantShade, ctx.glow, 0.17);
  ctx.light(dx, 2.0, dz, 7, 7);

  // ---- art and a plant beside the bathroom door
  const art2 = artMaterial(abstractArt(5, ["#e9e1d3", "#2f6f62", "#d9a88a", "#33456d"], 480, 360));
  ctx.disposables.push(art2);
  framed(b, { x: 6.95, y: 1.6, z: -1.2, rot: 0 }, 0.62, 0.48, art2, m.painted);
  plant(b, { x: 8.72, z: -0.92 }, "palm", m.terracotta, 1.2, 8);

  // ceiling lights for the lounge part
  ceilingLight(b, 7.3, C, 2.6, ctx.glow, 0.25);
  ctx.light(7.3, 2.75, 2.6, 8, 7.5);
  b.end();
}

// ======================================================================= kitchen

function kitchen(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("kitchen");
  const zb = HOUSE.z0; // back wall face (-4.6)
  const depth = 0.6;
  const zf = zb + depth;
  const x0 = HOUSE.x0 + 0.02;
  const x1 = 5.85;
  const counterTop = 0.9;
  const front = m.cabinetGreen;
  // plinth and carcass
  b.span(x0, 0, zb, x1, 0.1, zf - 0.06, m.plasticBlack);
  b.span(x0, 0.1, zb, x1, counterTop - 0.04, zf - 0.02, m.painted);
  b.collide(x0, zb, x1, zf + 0.03, 0, counterTop);
  b.blob((x0 + x1) / 2, zf - 0.1, x1 - x0, 0.25, 0, 0.6);
  // doors and drawers with brass pulls (the cooktop column gets drawers)
  const sinkX = 4.5;
  const cookX = 5.35;
  const fronts: Array<[number, number, "door" | "drawers"]> = [
    [x0, 3.2, "door"],
    [3.2, 3.8, "drawers"],
    [3.8, 4.5, "door"],
    [4.5, 5.05, "door"],
    [5.05, x1, "drawers"],
  ];
  for (const [a, c, kind] of fronts) {
    if (kind === "door") {
      b.span(a + 0.003, 0.13, zf - 0.02, c - 0.003, counterTop - 0.07, zf, front);
      b.span(c - 0.06, 0.55, zf, c - 0.05, 0.75, zf + 0.025, m.brass, { cast: false });
    } else {
      const rows = [
        [0.13, 0.35],
        [0.36, 0.6],
        [0.61, counterTop - 0.07],
      ];
      for (const [y0, y1] of rows) {
        b.span(a + 0.003, y0, zf - 0.02, c - 0.003, y1 - 0.004, zf, front);
        b.span((a + c) / 2 - 0.08, y1 - 0.06, zf, (a + c) / 2 + 0.08, y1 - 0.05, zf + 0.025, m.brass, { cast: false });
      }
    }
  }
  // worktop with a hole for the sink
  const sz0 = zb + 0.12;
  const sz1 = zb + 0.5;
  const sx0 = sinkX - 0.36;
  const sx1 = sinkX + 0.36;
  b.span(x0, counterTop - 0.04, zb, sx0, counterTop, zf + 0.02, m.quartz);
  b.span(sx1, counterTop - 0.04, zb, x1, counterTop, zf + 0.02, m.quartz);
  b.span(sx0, counterTop - 0.04, zb, sx1, counterTop, sz0, m.quartz);
  b.span(sx0, counterTop - 0.04, sz1, sx1, counterTop, zf + 0.02, m.quartz);
  // stainless basin
  b.span(sx0, counterTop - 0.22, sz0, sx1, counterTop - 0.2, sz1, m.brushed, { cast: false });
  b.span(sx0, counterTop - 0.22, sz0, sx0 + 0.01, counterTop - 0.04, sz1, m.brushed, { cast: false });
  b.span(sx1 - 0.01, counterTop - 0.22, sz0, sx1, counterTop - 0.04, sz1, m.brushed, { cast: false });
  b.span(sx0, counterTop - 0.22, sz0, sx1, counterTop - 0.04, sz0 + 0.01, m.brushed, { cast: false });
  b.span(sx0, counterTop - 0.22, sz1 - 0.01, sx1, counterTop - 0.04, sz1, m.brushed, { cast: false });
  b.cyl(0.03, 0.03, 0.005, m.steel, sinkX, counterTop - 0.197, (sz0 + sz1) / 2, { seg: 16, cast: false });
  // gooseneck tap
  const tap = new CatmullRomCurve3([
    new Vector3(sinkX, counterTop, zb + 0.07),
    new Vector3(sinkX, counterTop + 0.28, zb + 0.07),
    new Vector3(sinkX, counterTop + 0.36, zb + 0.15),
    new Vector3(sinkX, counterTop + 0.3, zb + 0.25),
    new Vector3(sinkX, counterTop + 0.22, zb + 0.26),
  ]);
  b.mesh(new TubeGeometry(tap, 24, 0.012, 10), m.chrome);
  b.cyl(0.025, 0.028, 0.05, m.chrome, sinkX, counterTop + 0.025, zb + 0.07, { seg: 16 });
  b.cyl(0.008, 0.008, 0.07, m.chrome, sinkX + 0.06, counterTop + 0.06, zb + 0.07, { rotZ: -0.6, seg: 8 });
  // cooktop, oven and hood
  b.span(cookX - 0.3, counterTop, zb + 0.06, cookX + 0.3, counterTop + 0.008, zb + 0.56, m.blackGlass, { cast: false });
  for (const [ox, oz, r] of [
    [-0.14, 0.17, 0.085],
    [0.14, 0.17, 0.065],
    [-0.14, 0.42, 0.065],
    [0.14, 0.42, 0.085],
  ]) {
    b.mesh(new TorusGeometry(r, 0.003, 4, 32), m.brushed, cookX + ox, counterTop + 0.009, zb + oz, { rotX: Math.PI / 2, cast: false });
  }
  b.span(cookX - 0.29, 0.14, zf - 0.005, cookX + 0.29, 0.72, zf + 0.004, m.blackGlass, { cast: false });
  b.cyl(0.01, 0.01, 0.5, m.steel, cookX, 0.68, zf + 0.04, { rotZ: Math.PI / 2, seg: 8 });
  b.span(cookX - 0.32, 1.55, zb, cookX + 0.32, 1.62, zb + 0.5, m.steel);
  b.span(cookX - 0.15, 1.62, zb, cookX + 0.15, C, zb + 0.3, m.steel);
  b.span(cookX - 0.3, 1.548, zb + 0.05, cookX + 0.3, 1.552, zb + 0.48, m.blackMetal, { cast: false });
  // splashback tiles (around the window)
  const tz = zb + 0.006;
  b.span(x0, counterTop, zb, 3.9, 1.5, tz, m.subwaySage, { cast: false });
  b.span(3.9, counterTop, zb, 5.1, 1.03, tz, m.subwaySage, { cast: false });
  b.span(5.1, counterTop, zb, x1, 1.55, tz, m.subwaySage, { cast: false });
  // wall cabinets left of the window, an oak shelf right of the hood
  b.span(x0, 1.5, zb, 3.82, 2.3, zb + 0.35, m.painted, { collide: false });
  b.span(x0 + 0.003, 1.505, zb + 0.35, 3.21, 2.295, zb + 0.37, front);
  b.span(3.215, 1.505, zb + 0.35, 3.817, 2.295, zb + 0.37, front);
  b.span(3.15, 1.56, zb + 0.37, 3.16, 1.74, zb + 0.39, m.brass, { cast: false });
  b.span(3.26, 1.56, zb + 0.37, 3.27, 1.74, zb + 0.39, m.brass, { cast: false });
  b.blob(3.2, zb + 0.18, 1.2, 0.35, 1.5 - 0.004, 0.3);
  // under-cabinet light strip
  b.span(x0 + 0.05, 1.495, zb + 0.28, 3.78, 1.5, zb + 0.31, ctx.glow, { cast: false, receive: false });
  // countertop things: kettle, utensil jar, chopping board, knife block, bowl of lemons
  vessel(
    b,
    2.95,
    counterTop,
    zb + 0.3,
    [
      [0, 0],
      [0.09, 0],
      [0.1, 0.08],
      [0.085, 0.18],
      [0.04, 0.22],
      [0.012, 0.24],
    ],
    m.steel,
  );
  b.rbox(0.13, 0.03, 0.03, 0.01, m.plasticBlack, 3.05, counterTop + 0.17, zb + 0.3, { rotZ: 0.6 });
  vessel(
    b,
    3.5,
    counterTop,
    zb + 0.18,
    [
      [0, 0],
      [0.055, 0],
      [0.06, 0.15],
      [0.062, 0.16],
    ],
    m.ceramic,
  );
  for (let i = 0; i < 4; i++)
    b.cyl(0.006, 0.006, 0.28, m.lightWood, 3.5 + (i - 1.5) * 0.015, counterTop + 0.22, zb + 0.18, { rotZ: (i - 1.5) * 0.1, seg: 6, cast: false });
  b.rbox(0.42, 0.022, 0.28, 0.01, m.lightWood, 3.75, counterTop + 0.011, zb + 0.4, { rotY: 0.12 });
  b.rbox(0.1, 0.22, 0.14, 0.01, m.walnut, 5.75, counterTop + 0.11, zb + 0.15);
  plant(b, { x: 4.02, y: 1.07, z: zb + 0.12 }, "herb", m.terracotta, 0.9, 14);
  plant(b, { x: 4.98, y: 1.07, z: zb + 0.12 }, "herb", m.terracotta, 0.9, 15);

  // ---- fridge, with a door that opens
  const fx0 = x1 + 0.03;
  const fx1 = 6.6;
  const fz1 = zb + 0.68;
  const fh = 1.86;
  b.span(fx0, 0, zb, fx0 + 0.03, fh, fz1, m.brushed);
  b.span(fx1 - 0.03, 0, zb, fx1, fh, fz1, m.brushed);
  b.span(fx0, 0, zb, fx1, fh, zb + 0.04, m.brushed);
  b.span(fx0, fh - 0.04, zb, fx1, fh, fz1, m.brushed);
  b.span(fx0, 0, zb, fx1, 0.08, fz1, m.brushed);
  b.span(fx0 + 0.03, 0.08, zb + 0.04, fx1 - 0.03, fh - 0.04, zb + 0.05, m.plasticWhite, { cast: false });
  b.span(fx0 + 0.03, 0.08, zb + 0.04, fx0 + 0.035, fh - 0.04, fz1 - 0.01, m.plasticWhite, { cast: false });
  b.span(fx1 - 0.035, 0.08, zb + 0.04, fx1 - 0.03, fh - 0.04, fz1 - 0.01, m.plasticWhite, { cast: false });
  for (const y of [0.55, 0.95, 1.35]) b.span(fx0 + 0.035, y, zb + 0.05, fx1 - 0.035, y + 0.008, fz1 - 0.1, m.glass, { cast: false });
  b.span(fx0 + 0.035, 0.08, zb + 0.05, fx1 - 0.035, 0.3, fz1 - 0.04, m.frosted, { cast: false });
  b.span(fx0 + 0.15, fh - 0.06, zb + 0.2, fx1 - 0.15, fh - 0.045, zb + 0.5, m.fridgeLight, { cast: false, receive: false });
  // groceries
  const items: Array<[number, number, number, number, number, string]> = [
    [6.0, 0.56, -4.35, 0.12, 0.18, "#f0e9d8"],
    [6.18, 0.56, -4.32, 0.08, 0.24, "#c94a32"],
    [6.36, 0.56, -4.36, 0.14, 0.1, "#e2a83b"],
    [6.05, 0.96, -4.3, 0.18, 0.12, "#7fae4a"],
    [6.32, 0.96, -4.38, 0.1, 0.2, "#3d5a80"],
    [6.15, 1.36, -4.32, 0.22, 0.08, "#efe6d6"],
    [6.42, 1.36, -4.36, 0.07, 0.22, "#2f6f62"],
  ];
  for (const [x, y, z, w, h, c] of items) b.box(w, h, w * 0.9, m.tinted, x, y + h / 2, z, { color: c, cast: false });
  b.collide(fx0, zb, fx1, fz1, 0, fh);
  b.blob((fx0 + fx1) / 2, fz1 - 0.3, 0.75, 0.7, 0, 0.6);
  const fridge = new Door({
    name: "fridge-door",
    hinge: { x: fx1 - 0.01, y: 0.09, z: fz1 + 0.032 },
    dir: { x: -1, z: 0 },
    width: fx1 - fx0 - 0.02,
    height: fh - 0.12,
    thickness: 0.06,
    swing: 1,
    maxAngle: 1.9,
    collides: false,
    label: { open: "Open the fridge", close: "Close the fridge" },
  });
  const fw = fridge.opts.width;
  const leafMesh = (w: number, h: number, d: number, mat: Material, x: number, y: number, z: number) => {
    const mesh = b.box(w, h, d, mat, x, y, z);
    mesh.removeFromParent();
    fridge.leaf.add(mesh);
  };
  leafMesh(fw, fridge.opts.height, 0.06, m.brushed, fw / 2, fridge.opts.height / 2, 0);
  leafMesh(fw - 0.06, fridge.opts.height - 0.08, 0.02, m.plasticWhite, fw / 2, fridge.opts.height / 2, 0.035);
  leafMesh(0.025, 0.7, 0.03, m.steel, fw - 0.05, 1.0, -0.05);
  for (const y of [0.35, 0.8, 1.25]) leafMesh(fw - 0.1, 0.06, 0.08, m.frosted, fw / 2, y, 0.085);
  b.add(fridge.pivot);
  b.keep(fridge.pivot);
  ctx.doors.push(fridge);
  ctx.interact.push({
    id: "fridge-door",
    box: new Box3(new Vector3(fx0, 0.1, fz1 - 0.05), new Vector3(fx1, fh, fz1 + 0.1)),
    label: () => fridge.label(),
    act: (from) => {
      fridge.toggle(from);
      return fridge.isOpen ? "Mango lassi, leftover biryani and too much yoghurt." : null;
    },
  });

  // ---- island
  const ix0 = 3.4;
  const ix1 = 5.4;
  const iz0 = -2.75;
  const iz1 = -1.95;
  b.span(ix0 + 0.05, 0, iz0 + 0.05, ix1 - 0.05, 0.1, iz1 - 0.05, m.plasticBlack);
  b.span(ix0, 0.1, iz0, ix1, counterTop - 0.04, iz1 - 0.2, m.painted);
  for (let x = ix0; x < ix1 - 0.01; x += 0.5) b.span(x + 0.003, 0.13, iz0 - 0.02, x + 0.497, counterTop - 0.07, iz0, front);
  for (let x = ix0; x < ix1 - 0.01; x += 0.5) b.span(x + 0.22, 0.75, iz0 - 0.045, x + 0.28, 0.76, iz0 - 0.02, m.brass, { cast: false });
  b.span(ix0 - 0.03, counterTop - 0.04, iz0 - 0.04, ix1 + 0.03, counterTop, iz1 + 0.02, m.quartz);
  b.collide(ix0 - 0.03, iz0 - 0.05, ix1 + 0.03, iz1 + 0.02, 0, counterTop);
  b.blob((ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0, 0, 0.7);
  for (const x of [3.85, 4.4, 4.95]) barStool(b, { x, z: iz1 + 0.32 });
  vessel(
    b,
    4.4,
    counterTop,
    -2.35,
    [
      [0, 0],
      [0.13, 0.005],
      [0.17, 0.06],
      [0.18, 0.09],
    ],
    m.walnut,
  );
  for (let i = 0; i < 5; i++)
    b.sphere(0.035, m.tinted, 4.4 + Math.cos(i * 1.3) * 0.07, counterTop + 0.06 + (i === 4 ? 0.035 : 0), -2.35 + Math.sin(i * 1.3) * 0.07, {
      color: "#e9c43b",
      seg: 10,
      sx: 1.25,
    });
  const glassShade = new MeshStandardMaterial({ color: "#d9d2c3", roughness: 0.15, metalness: 0, transparent: true, opacity: 0.75, side: DoubleSide });
  ctx.disposables.push(glassShade);
  for (const x of [3.95, 4.85]) pendant(b, x, C, -2.35, 1.25, glassShade, ctx.glow, 0.13);
  ctx.light(4.4, 2.6, -2.9, 7, 7);
  b.end();
}

// ======================================================================= bathroom

function bathroom(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("bathroom");
  const x0 = 6.72;
  const x1 = 9.0;
  const z0 = HOUSE.z0;
  // ---- walk-in shower in the north-east corner
  const sx = 7.85;
  const sz = -3.5;
  b.span(sx, 0, z0, x1, 0.035, sz, m.slate, { cast: false });
  b.span(sx, 0.035, sz - 0.01, x1, 2.05, sz, m.showerGlass, { cast: false, receive: false });
  b.span(sx, 0.035, z0, sx + 0.01, 2.05, -3.95, m.showerGlass, { cast: false, receive: false });
  b.span(sx - 0.005, 0.035, sz - 0.015, x1, 0.06, sz + 0.005, m.chrome, { cast: false });
  b.span(sx, 2.04, sz - 0.015, x1, 2.06, sz + 0.005, m.chrome, { cast: false });
  b.collide(sx - 0.02, sz - 0.03, x1, sz + 0.02, 0, 2.1);
  b.collide(sx - 0.02, z0, sx + 0.03, -3.95, 0, 2.1);
  b.span(8.3, 0.036, -4.08, 8.5, 0.038, -4.02, m.steel, { cast: false });
  // rain head on an arm, mixer and a niche with bottles
  b.cyl(0.012, 0.012, 0.35, m.chrome, 8.42, 2.2, z0 + 0.17, { rotX: Math.PI / 2, seg: 8 });
  b.cyl(0.13, 0.13, 0.012, m.chrome, 8.42, 2.19, z0 + 0.34, { seg: 28 });
  b.cyl(0.035, 0.035, 0.05, m.chrome, 8.42, 1.1, z0 + 0.025, { rotX: Math.PI / 2, seg: 16 });
  b.rbox(0.025, 0.025, 0.08, 0.008, m.chrome, 8.42, 1.1, z0 + 0.08);
  b.span(8.7, 1.05, z0, 8.98, 1.45, z0 + 0.012, m.slate, { cast: false });
  for (const [x, h, c] of [
    [8.75, 0.2, "#f0ece4"],
    [8.82, 0.16, "#2f6f62"],
    [8.9, 0.18, "#d9a88a"],
  ] as Array<[number, number, string]>) {
    b.cyl(0.025, 0.025, h, m.tinted, x, 1.05 + h / 2, z0 + 0.05, { color: c, seg: 12 });
  }
  const water = createRisingParticles({
    count: ctx.mobile ? 30 : 60,
    origin: new Vector3(8.42, 2.17, z0 + 0.34),
    color: "#cfe6f5",
    size: 10,
    spread: 0.6,
    height: -2.6,
    speed: 0.9,
    wobble: 0.004,
    opacity: 0.5,
    seed: 3,
  });
  water.visible = false;
  b.add(water);
  b.keep(water);
  ctx.disposables.push(water.geometry, water.material as Material);
  ctx.updates.push((_dt, t) => {
    if (water.visible) (water.material as unknown as { uniforms: { uTime: { value: number } } }).uniforms.uTime.value = t;
  });
  ctx.interact.push({
    id: "shower",
    box: new Box3(new Vector3(8.0, 0.8, z0), new Vector3(8.8, 2.3, z0 + 0.5)),
    label: () => (water.visible ? "Turn off the shower" : "Turn on the shower"),
    act: () => {
      water.visible = !water.visible;
      return water.visible ? "Nice and warm." : null;
    },
  });

  // ---- wall-hung toilet on the west wall
  const tz = -2.95;
  b.span(x0, 0, tz - 0.3, x0 + 0.16, 1.1, tz + 0.3, m.bathWall, { collide: true });
  b.span(x0 + 0.16, 1.0, tz - 0.3, x0 + 0.17, 1.01, tz + 0.3, m.chrome, { cast: false });
  b.rbox(0.008, 0.15, 0.22, 0.004, m.chrome, x0 + 0.164, 0.96, tz);
  b.push(x0 + 0.16, 0, tz, Math.PI / 2);
  b.rbox(0.36, 0.3, 0.54, 0.14, m.ceramic, 0, 0.27, 0.28, { seg: 5 });
  b.rbox(0.37, 0.03, 0.5, 0.12, m.ceramic, 0, 0.435, 0.27, { seg: 5 });
  b.pop();
  b.collide(x0, tz - 0.2, x0 + 0.72, tz + 0.2, 0, 0.45);
  b.blob(x0 + 0.4, tz, 0.5, 0.36, 0, 0.35);
  b.cyl(0.006, 0.006, 0.14, m.chrome, x0 + 0.03, 0.65, tz + 0.45, { rotX: Math.PI / 2, seg: 8 });
  b.cyl(0.055, 0.055, 0.11, m.paper, x0 + 0.08, 0.6, tz + 0.45, { rotX: Math.PI / 2, seg: 16 });

  // ---- floating vanity with a vessel basin and a backlit mirror on the east wall
  const vz = -2.35;
  b.span(x1 - 0.5, 0.42, vz - 0.5, x1, 0.82, vz + 0.5, m.walnut, { collide: true });
  b.span(x1 - 0.505, 0.6, vz - 0.495, x1 - 0.5, 0.61, vz + 0.495, m.blackMetal, { cast: false });
  b.span(x1 - 0.52, 0.82, vz - 0.52, x1, 0.85, vz + 0.52, m.quartz);
  b.collide(x1 - 0.52, vz - 0.52, x1, vz + 0.52, 0, 0.86);
  b.blob(x1 - 0.25, vz, 0.5, 1.0, 0, 0.35);
  vessel(
    b,
    x1 - 0.27,
    0.85,
    vz,
    [
      [0, 0],
      [0.12, 0.004],
      [0.2, 0.06],
      [0.21, 0.12],
      [0.2, 0.125],
      [0.185, 0.07],
      [0.0, 0.02],
    ],
    m.ceramic,
  );
  const vtap = new CatmullRomCurve3([
    new Vector3(x1 - 0.06, 0.85, vz),
    new Vector3(x1 - 0.06, 1.15, vz),
    new Vector3(x1 - 0.15, 1.17, vz),
    new Vector3(x1 - 0.22, 1.12, vz),
  ]);
  b.mesh(new TubeGeometry(vtap, 16, 0.01, 8), m.chrome);
  b.span(x1 - 0.02, 1.15, vz - 0.48, x1, 1.95, vz + 0.48, ctx.glow, { cast: false, receive: false });
  b.span(x1 - 0.035, 1.18, vz - 0.45, x1 - 0.02, 1.92, vz + 0.45, m.mirror, { cast: false });
  b.cyl(0.03, 0.03, 0.12, m.tinted, x1 - 0.12, 0.91, vz - 0.38, { color: "#e9e4da", seg: 12 });
  b.cyl(0.035, 0.03, 0.09, m.tinted, x1 - 0.12, 0.895, vz + 0.4, { color: "#2f6f62", seg: 12 });
  // towel ring and a folded towel
  b.mesh(new TorusGeometry(0.09, 0.008, 6, 24), m.chrome, x1 - 0.02, 1.25, vz + 0.75, { rotY: Math.PI / 2 });
  b.rbox(0.05, 0.38, 0.22, 0.02, m.towel, x1 - 0.05, 1.08, vz + 0.75);
  b.span(x1 - 0.06, 0.95, -3.2, x1 - 0.02, 0.97, -2.95, m.chrome, { cast: false });
  b.rbox(0.04, 0.5, 0.28, 0.02, m.towel, x1 - 0.06, 0.73, -3.07);
  // bath mat and a plant
  const mat = plainRug(11, "#dfe6e1", "#9fb3a6");
  ctx.disposables.push(mat);
  rug(b, mat, 8.2, 0, -2.35, 0.55, 0.85);
  plant(b, { x: 6.98, z: -1.62 }, "snake", m.potWhite, 0.9, 4);
  ceilingLight(b, 7.85, C, -2.6, ctx.glow, 0.2);
  ctx.light(7.85, 2.75, -2.6, 5, 5);
  b.end();
}

// ======================================================================= bedroom

function bedroom(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("bedroom");
  const lampShade = shade("#f3ece0");
  ctx.disposables.push(lampShade);
  const bx = 11.2;
  const z0 = HOUSE.z0;
  const bw = 1.66;
  const bl = 2.08;
  const bz = z0 + 0.06 + bl / 2;
  // headboard, frame, mattress, duvet, pillows, throw
  b.rbox(bw + 0.14, 1.12, 0.1, 0.04, m.sofaWarm, bx, 0.56, z0 + 0.05);
  for (let i = 0; i < 6; i++)
    b.rbox((bw + 0.06) / 6 - 0.02, 0.8, 0.06, 0.025, m.sofaWarm, bx - (bw + 0.06) / 2 + ((bw + 0.06) / 6) * (i + 0.5), 0.62, z0 + 0.12, { seg: 3 });
  b.span(bx - bw / 2, 0.12, z0 + 0.1, bx + bw / 2, 0.3, z0 + 0.06 + bl, m.walnut);
  for (const sx of [-1, 1]) for (const zz of [z0 + 0.2, z0 + bl - 0.05]) b.cyl(0.025, 0.02, 0.12, m.walnut, bx + sx * (bw / 2 - 0.08), 0.06, zz, { seg: 10 });
  b.rbox(bw - 0.06, 0.24, bl - 0.08, 0.06, m.linen, bx, 0.42, bz + 0.02);
  b.rbox(bw + 0.04, 0.08, bl - 0.5, 0.04, m.duvet, bx, 0.56, bz + 0.25, { seg: 4 });
  b.rbox(bw + 0.08, 0.36, 0.05, 0.025, m.duvet, bx, 0.39, z0 + 0.06 + bl - 0.01);
  for (const sx of [-1, 1]) {
    b.span(bx + sx * (bw / 2 + 0.035), 0.24, bz - 0.5, bx + sx * (bw / 2 + 0.06), 0.6, bz + 0.98, m.duvet);
  }
  b.rbox(bw + 0.1, 0.06, 0.55, 0.03, m.cushionMustard, bx, 0.62, z0 + bl - 0.32);
  for (const sx of [-1, 1]) b.rbox(0.68, 0.14, 0.42, 0.07, m.linen, bx + sx * 0.38, 0.62, z0 + 0.36, { rotX: -0.35, seg: 4 });
  b.rbox(0.42, 0.34, 0.12, 0.06, m.cushionNavy, bx - 0.25, 0.75, z0 + 0.58, { rotX: -0.3, seg: 4 });
  b.rbox(0.42, 0.34, 0.12, 0.06, m.cushionClay, bx + 0.22, 0.74, z0 + 0.6, { rotX: -0.25, rotZ: 0.08, seg: 4 });
  b.collide(bx - bw / 2 - 0.08, z0, bx + bw / 2 + 0.08, z0 + 0.06 + bl, 0, 0.65);
  b.blob(bx, bz, bw + 0.1, bl, 0, 0.8);
  ctx.interact.push({
    id: "bed",
    box: new Box3(new Vector3(bx - bw / 2, 0.3, z0 + 0.6), new Vector3(bx + bw / 2, 0.75, z0 + bl)),
    label: () => "Take a nap",
    act: () => "Five more minutes… Okay, back to exploring.",
  });
  // bedside tables with lamps that switch
  for (const sx of [-1, 1]) {
    const x = bx + sx * (bw / 2 + 0.36);
    b.span(x - 0.23, 0.12, z0 + 0.02, x + 0.23, 0.55, z0 + 0.44, m.lightWood);
    b.span(x - 0.21, 0.14, z0 + 0.44, x + 0.21, 0.33, z0 + 0.45, m.lightWood, { cast: false });
    b.span(x - 0.05, 0.27, z0 + 0.45, x + 0.05, 0.28, z0 + 0.465, m.brass, { cast: false });
    for (const lx of [-0.19, 0.19]) b.cyl(0.012, 0.012, 0.12, m.brass, x + lx, 0.06, z0 + 0.4, { seg: 8 });
    b.collide(x - 0.23, z0, x + 0.23, z0 + 0.46, 0, 0.6);
    b.blob(x, z0 + 0.24, 0.46, 0.42, 0, 0.45);
    b.push(x, 0.55, z0 + 0.22, 0);
    const pts: Array<[number, number]> = [
      [0, 0],
      [0.06, 0.004],
      [0.075, 0.08],
      [0.05, 0.18],
      [0.018, 0.24],
      [0.012, 0.28],
    ];
    vessel(b, 0, 0, 0, pts, sx < 0 ? m.terracotta : m.ceramic);
    b.mesh(makeShade(0.09, 0.14, 0.18), lampShade, 0, 0.26, 0, { cast: false });
    const bulb = b.sphere(0.03, ctx.glow, 0, 0.31, 0, { cast: false, receive: false });
    b.pop();
    switchable(ctx, `bedlamp${sx}`, bulb, "bedside lamp");
  }
  b.push(bx + bw / 2 + 0.46, 0.55, z0 + 0.32, 0.3);
  books(b, -0.08, 0.1, 0, 0, 0.16, 41, 0.18);
  b.pop();
  // art over the bed
  const art = artMaterial(abstractArt(7, ["#efe8dc", "#a9b59c", "#c9a25c", "#5f7a63"], 640, 320));
  ctx.disposables.push(art);
  framed(b, { x: bx, y: 1.78, z: z0, rot: 0 }, 1.3, 0.62, art, m.lightWood);
  // rug and the bench at the foot of the bed
  const rugTex = plainRug(101);
  ctx.disposables.push(rugTex);
  rug(b, rugTex, bx, 0, bz + 0.4, 2.5, 1.9);
  b.rbox(1.2, 0.08, 0.4, 0.03, m.cushionNavy, bx, 0.44, z0 + bl + 0.32);
  for (const sx of [-1, 1]) b.span(bx + sx * 0.55 - 0.02, 0, z0 + bl + 0.14, bx + sx * 0.55 + 0.02, 0.4, z0 + bl + 0.5, m.brass);
  b.collide(bx - 0.6, z0 + bl + 0.12, bx + 0.6, z0 + bl + 0.52, 0, 0.48);
  b.blob(bx, z0 + bl + 0.32, 1.2, 0.4, 0, 0.4);

  // ---- wardrobe along the west wall: four doors that open onto clothes
  const wx0 = HOUSE.x0 + 6.54; // 9.12, the wall face
  const wx1 = wx0 + 0.6;
  const wz0 = -4.0;
  const wz1 = -1.7;
  const wh = 2.35;
  b.span(wx0, 0, wz0, wx1, 0.08, wz1, m.plasticBlack);
  b.span(wx0, 0.08, wz0, wx1, 0.1, wz1, m.painted);
  b.span(wx0, wh - 0.03, wz0, wx1, wh, wz1, m.painted);
  b.span(wx0, 0.08, wz0, wx1, wh, wz0 + 0.02, m.painted);
  b.span(wx0, 0.08, wz1 - 0.02, wx1, wh, wz1, m.painted);
  b.span(wx0, 0.08, wz0, wx0 + 0.02, wh, wz1, m.painted);
  b.span(wx0, 0.08, (wz0 + wz1) / 2 - 0.01, wx1 - 0.02, wh, (wz0 + wz1) / 2 + 0.01, m.painted);
  // inside: a rail of hanging clothes on one side, shelves on the other
  b.cyl(0.012, 0.012, (wz1 - wz0) / 2 - 0.04, m.chrome, wx0 + 0.3, 1.95, (wz0 + (wz0 + wz1) / 2) / 2, { rotX: Math.PI / 2, seg: 8 });
  const clothes = ["#33456d", "#e9e4da", "#5f7a63", "#c9bba6", "#2b2d30", "#bb6a4b", "#d2a043", "#3f6463"];
  for (let i = 0; i < 9; i++) {
    const z = wz0 + 0.08 + i * 0.115;
    b.rbox(0.44, 0.9 + (i % 3) * 0.12, 0.04, 0.02, m.tinted, wx0 + 0.3, 1.45 - (i % 3) * 0.06, z, { color: clothes[i % clothes.length], cast: false });
  }
  for (const y of [0.55, 1.05, 1.55, 2.0]) {
    b.span(wx0 + 0.02, y, (wz0 + wz1) / 2 + 0.01, wx1 - 0.02, y + 0.02, wz1 - 0.02, m.painted, { cast: false });
    for (let i = 0; i < 3; i++)
      b.rbox(0.36, 0.1 + i * 0.01, 0.28, 0.03, m.tinted, wx0 + 0.3, y + 0.07 + i * 0.1, (wz0 + wz1) / 2 + 0.32 + (i % 2) * 0.05, {
        color: clothes[(i + Math.round(y * 3)) % clothes.length],
        cast: false,
      });
  }
  b.span(wx0 + 0.04, wh - 0.06, wz0 + 0.1, wx0 + 0.5, wh - 0.05, wz1 - 0.1, ctx.glow, { cast: false, receive: false });
  b.collide(wx0, wz0, wx1 + 0.03, wz1, 0, wh);
  b.blob(wx0 + 0.3, (wz0 + wz1) / 2, 0.6, wz1 - wz0, 0, 0.6);
  const dw = (wz1 - wz0) / 4;
  for (let i = 0; i < 4; i++) {
    const lowHinge = i % 2 === 0;
    const za = wz0 + dw * i;
    const zb = za + dw;
    const door = new Door({
      name: `wardrobe-${i}`,
      hinge: { x: wx1 + 0.012, y: 0.11, z: lowHinge ? za + 0.003 : zb - 0.003 },
      dir: { x: 0, z: lowHinge ? 1 : -1 },
      width: dw - 0.008,
      height: wh - 0.15,
      thickness: 0.022,
      swing: lowHinge ? 1 : -1,
      maxAngle: 1.75,
      collides: false,
      label: { open: "Open the wardrobe", close: "Close the wardrobe" },
    });
    const w = door.opts.width;
    const h = door.opts.height;
    const add = (sx: number, sy: number, sz: number, mat: Material, x: number, y: number, z: number) => {
      const mesh = b.box(sx, sy, sz, mat, x, y, z);
      mesh.removeFromParent();
      door.leaf.add(mesh);
    };
    add(w, h, 0.022, m.painted, w / 2, h / 2, 0);
    add(w - 0.12, h - 0.2, 0.006, m.plasticWhite, w / 2, h / 2, 0.012 * (lowHinge ? -1 : 1));
    add(0.02, 0.32, 0.02, m.brass, w - 0.04, 1.05, 0.024 * (lowHinge ? -1 : 1));
    b.add(door.pivot);
    b.keep(door.pivot);
    ctx.doors.push(door);
    ctx.interact.push({
      id: door.pivot.name,
      box: door.box,
      label: () => door.label(),
      act: (from) => {
        door.toggle(from);
      },
    });
  }

  // ---- dresser with a round mirror on the south wall
  const dz1 = -0.6;
  b.span(11.3, 0.1, dz1 - 0.46, 12.6, 0.82, dz1, m.walnut, { collide: true });
  for (const x of [11.3, 12.6 - 0.04]) b.span(x, 0, dz1 - 0.42, x + 0.04, 0.1, dz1 - 0.04, m.blackMetal);
  for (const y of [0.34, 0.58]) b.span(11.32, y, dz1 - 0.465, 12.58, y + 0.004, dz1 - 0.46, m.blackMetal, { cast: false });
  b.blob(11.95, dz1 - 0.23, 1.3, 0.46, 0, 0.5);
  b.cyl(0.42, 0.42, 0.025, m.brass, 11.95, 1.5, dz1 - 0.015, { rotX: Math.PI / 2, seg: 48 });
  b.cyl(0.4, 0.4, 0.01, m.mirror, 11.95, 1.5, dz1 - 0.03, { rotX: Math.PI / 2, seg: 48, cast: false });
  vessel(
    b,
    11.55,
    0.82,
    dz1 - 0.22,
    [
      [0, 0],
      [0.05, 0],
      [0.06, 0.1],
      [0.02, 0.2],
      [0.025, 0.24],
    ],
    m.ceramic,
  );
  for (const [x, c] of [
    [12.25, "#c9a25c"],
    [12.35, "#e9e4da"],
  ] as Array<[number, string]>) {
    b.rbox(0.05, 0.11, 0.05, 0.012, m.tinted, x, 0.875, dz1 - 0.25, { color: c });
  }
  plant(b, { x: 12.72, z: -1.36 }, "fig", m.terracotta, 0.85, 6);
  curtains(b, "z", HOUSE.x1 + 0.1, -1, -3.0, -1.6, 0, 2.25);
  ceilingLight(b, bx, C, -2.6, ctx.glow, 0.26);
  ctx.light(bx, 2.7, -2.4, 6, 6);
  b.end();
}

/** An open lamp shade. */
function makeShade(rTop: number, rBottom: number, h: number) {
  return new LatheGeometry([new Vector2(rBottom, 0), new Vector2(rTop, h)], 32);
}

// ======================================================================= hall

function hall(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("hall");
  // a short wall between the living room and the entrance
  b.wall({
    axis: "z",
    at: 9.06,
    from: 2.2,
    to: HOUSE.z1,
    thickness: 0.12,
    y0: 0,
    y1: C,
    neg: m.paintWarm,
    pos: m.paintWhite,
    skirtNeg: m.painted,
    skirtPos: m.painted,
  });
  // console with a mirror on the stair wall
  const wx = 10.8;
  b.span(wx - 0.32, 0.78, 1.0, wx, 0.82, 2.4, m.walnut);
  for (const z of [1.03, 2.37]) b.span(wx - 0.3, 0, z - 0.02, wx - 0.26, 0.78, z + 0.02, m.blackMetal);
  b.span(wx - 0.3, 0.12, 1.03, wx - 0.26, 0.14, 2.37, m.blackMetal);
  b.collide(wx - 0.32, 1.0, wx, 2.4, 0, 0.85);
  b.blob(wx - 0.16, 1.7, 0.3, 1.4, 0, 0.45);
  b.span(wx - 0.03, 1.15, 1.25, wx, 2.05, 2.15, m.brass);
  b.span(wx - 0.035, 1.18, 1.28, wx - 0.03, 2.02, 2.12, m.mirror, { cast: false });
  vessel(
    b,
    wx - 0.16,
    0.82,
    1.3,
    [
      [0, 0],
      [0.07, 0],
      [0.09, 0.06],
      [0.1, 0.07],
    ],
    m.ceramicDark,
  );
  b.sphere(0.012, m.brass, wx - 0.16, 0.85, 1.32, { seg: 8 });
  b.sphere(0.012, m.brass, wx - 0.13, 0.85, 1.28, { seg: 8 });
  plant(b, { x: wx - 0.16, y: 0.82, z: 2.15 }, "herb", m.potCharcoal, 1.2, 9);
  // doormat, shoe bench and hooks by the front door
  const mat = plainRug(21, "#7a6a55", "#5a4d3c");
  ctx.disposables.push(mat);
  rug(b, mat, FRONT_DOOR.x, 0, HOUSE.z1 - 0.45, 0.95, 0.6);
  b.span(9.14, 0.4, 2.4, 9.5, 0.45, 3.7, m.lightWood, { collide: true });
  for (const z of [2.45, 3.65]) b.span(9.16, 0, z - 0.02, 9.46, 0.4, z + 0.02, m.lightWood);
  b.span(9.16, 0.12, 2.45, 9.46, 0.14, 3.65, m.lightWood);
  for (const [z, c] of [
    [2.6, "#2b2d30"],
    [2.85, "#2b2d30"],
    [3.15, "#e9e4da"],
    [3.4, "#e9e4da"],
  ] as Array<[number, string]>) {
    b.rbox(0.26, 0.09, 0.1, 0.04, m.tinted, 9.3, 0.185, z, { color: c });
  }
  b.blob(9.32, 3.05, 0.36, 1.3, 0, 0.4);
  b.span(9.12, 1.65, 2.5, 9.14, 1.72, 3.6, m.walnut, { cast: false });
  for (const z of [2.7, 3.1, 3.5]) b.cyl(0.012, 0.012, 0.08, m.brass, 9.18, 1.68, z, { rotZ: Math.PI / 2, seg: 8 });
  b.rbox(0.06, 0.8, 0.4, 0.03, m.tinted, 9.2, 1.25, 3.1, { color: "#5f7a63" });
  // a sign at the foot of the stairs
  const sign = signTexture(["UPSTAIRS", "& ROOFTOP"], "↑", ctx.fonts.sans);
  const signMat = new MeshStandardMaterial({ map: sign, roughness: 0.6 });
  ctx.disposables.push(sign, signMat);
  b.mesh(new PlaneGeometry(0.42, 0.28), signMat, 11.37, 2.3, STAIR.flight1 + 0.004, { cast: false, keepUV: true });
  const art = artMaterial(abstractArt(9, ["#e9e1d3", "#33456d", "#c4693e"], 360, 480));
  ctx.disposables.push(art);
  framed(b, { x: 10.5, y: 1.6, z: -0.48, rot: 0 }, 0.42, 0.56, art, m.blackMetal);
  for (const z of [0.6, 2.8]) ceilingLight(b, 9.95, C, z, ctx.glow, 0.16);
  ctx.light(10.5, 2.6, 2.0, 6, 7);
  b.end();
}

/** A small painted wayfinding sign. */
export function signTexture(lines: string[], arrow: string, font: string) {
  const { canvas, ctx } = createCanvas(420, 280);
  ctx.fillStyle = "#1c2a44";
  roundRect(ctx, 0, 0, 420, 280, 22);
  ctx.fill();
  ctx.fillStyle = "#f4ead8";
  ctx.font = `700 92px ${font}`;
  ctx.textAlign = "center";
  ctx.fillText(arrow, 210, 110);
  ctx.font = `700 40px ${font}`;
  lines.forEach((l, i) => ctx.fillText(l, 210, 175 + i * 48));
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildGroundFloor(ctx: RoomContext) {
  living(ctx);
  kitchen(ctx);
  bathroom(ctx);
  bedroom(ctx);
  hall(ctx);
}
