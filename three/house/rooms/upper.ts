import { Box3, CanvasTexture, DoubleSide, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three";
import { projects } from "@/content/portfolio";
import { createCanvas } from "../../core/textures";
import { armchair, books, ceilingLight, coffeeTable, curtains, floorLamp, plant, rug, sideTable, sofa, vessel } from "../furniture";
import { HOUSE, LEVELS, SLAB, STAIR } from "../layout";
import { kilim } from "../textures";
import type { RoomContext } from "../types";
import { signTexture } from "./ground";

/**
 * The first-floor lounge: a gallery wall of framed project screenshots, a
 * bookcase, a sofa and a reading chair by the window. The two private rooms
 * behind it stay locked.
 */

const L = LEVELS[1];
const C = LEVELS[2] - SLAB;

/** Brass plaque under each picture with the project name. */
function plaqueTexture(title: string, subtitle: string, fonts: { sans: string; mono: string }) {
  const { canvas, ctx } = createCanvas(512, 128);
  const g = ctx.createLinearGradient(0, 0, 512, 128);
  g.addColorStop(0, "#d8b26a");
  g.addColorStop(0.5, "#f0d394");
  g.addColorStop(1, "#c49a52");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#3a2c14";
  ctx.textAlign = "center";
  ctx.font = `700 44px ${fonts.sans}`;
  ctx.fillText(title, 256, 58, 480);
  ctx.font = `500 26px ${fonts.mono}`;
  ctx.fillText(subtitle.toUpperCase(), 256, 100, 480);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildUpperFloor(ctx: RoomContext) {
  const { b } = ctx;
  const m = b.m;
  b.begin("lounge");
  const lampShade = new MeshStandardMaterial({ color: "#efe6d6", roughness: 0.9, side: DoubleSide, emissive: "#ffcf96", emissiveIntensity: 0.18 });
  ctx.disposables.push(lampShade);

  // ---- project gallery on the navy wall (x = 6.72, facing +x)
  const wallX = 6.72;
  const fw = 0.86;
  const fh = 0.56;
  const shown = projects.slice(0, 6);
  shown.forEach((p, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const z = 1.45 + col * 1.02;
    const y = L + (row === 0 ? 1.92 : 1.2);
    b.push(wallX, y, z, Math.PI / 2);
    b.box(fw, fh, 0.035, m.walnut, 0, 0, 0.0175, { cast: false });
    b.box(fw - 0.05, fh - 0.05, 0.004, m.paper, 0, 0, 0.037, { cast: false });
    const pic = new MeshStandardMaterial({ color: "#d9dde4", roughness: 0.5 });
    ctx.disposables.push(pic);
    const iw = fw - 0.16;
    const ih = fh - 0.16;
    b.mesh(new PlaneGeometry(iw, ih), pic, 0, 0, 0.041, { cast: false, keepUV: true });
    const plaque = plaqueTexture(p.title, p.subtitle, ctx.fonts);
    const plaqueMat = new MeshStandardMaterial({ map: plaque, roughness: 0.35, metalness: 0.6 });
    ctx.disposables.push(plaque, plaqueMat);
    b.mesh(new PlaneGeometry(0.3, 0.075), plaqueMat, 0, -fh / 2 - 0.07, 0.004, { cast: false, keepUV: true });
    b.pop();
    ctx.loadTexture(p.image, (tex, img) => {
      // show the top of the full-page screenshot at the frame's aspect
      const visible = Math.min(1, img.naturalWidth / (iw / ih) / img.naturalHeight);
      tex.repeat.set(1, visible);
      tex.offset.set(0, 1 - visible);
      pic.map = tex;
      pic.color.set("#ffffff");
      pic.needsUpdate = true;
    });
    ctx.interact.push({
      id: `project-${p.slug}`,
      box: new Box3(new Vector3(wallX, y - fh / 2, z - fw / 2), new Vector3(wallX + 0.08, y + fh / 2, z + fw / 2)),
      label: () => (p.url ? `${p.title} · visit the site ↗` : `${p.title} · ${p.subtitle}`),
      act: () => {
        if (p.url) {
          window.open(p.url, "_blank", "noopener,noreferrer");
          return `Opening ${p.title} in a new tab`;
        }
        return `${p.detailsTitle}: ${p.stack.slice(0, 4).join(", ")}`;
      },
    });
  });
  // a picture light bar over each row
  for (const row of [0, 1]) {
    const y = L + (row === 0 ? 1.92 : 1.2) + fh / 2 + 0.1;
    b.cyl(0.018, 0.018, 3.1, m.brass, wallX + 0.09, y, 2.47, { rotX: Math.PI / 2, seg: 10, cast: false });
    for (const z of [1.45, 2.47, 3.49]) b.box(0.08, 0.012, 0.01, m.brass, wallX + 0.045, y, z, { cast: false });
  }
  b.blob(wallX + 0.2, 2.47, 0.3, 3.1, L, 0.25);

  // ---- bookcase on the north wall
  const bz = -0.48;
  const bx0 = 8.45;
  const bx1 = 10.72;
  const bh = 2.3;
  const bd = 0.34;
  b.span(bx0, L, bz, bx1, L + 0.08, bz + bd, m.walnut);
  b.span(bx0, L + bh - 0.03, bz, bx1, L + bh, bz + bd, m.walnut);
  for (const x of [bx0, (bx0 * 2 + bx1) / 3, (bx0 + bx1 * 2) / 3, bx1 - 0.025]) b.span(x, L, bz, x + 0.025, L + bh, bz + bd, m.walnut);
  const shelves = [L + 0.08, L + 0.55, L + 1.0, L + 1.45, L + 1.9];
  shelves.slice(1).forEach((y) => b.span(bx0, y, bz, bx1, y + 0.025, bz + bd, m.walnut));
  b.collide(bx0, bz, bx1, bz + bd, L, L + bh);
  b.blob((bx0 + bx1) / 2, bz + bd / 2, bx1 - bx0, bd, L, 0.5);
  const third = (bx1 - bx0) / 3;
  shelves.forEach((y, s) => {
    for (let c = 0; c < 3; c++) {
      const xa = bx0 + c * third + 0.03;
      const xb = xa + third - 0.06;
      if ((s + c) % 4 === 3) {
        // a few objects instead of books
        vessel(
          b,
          (xa + xb) / 2,
          y + 0.025,
          bz + 0.17,
          [
            [0, 0],
            [0.06, 0],
            [0.08, 0.1],
            [0.05, 0.2],
            [0.03, 0.24],
          ],
          s % 2 ? m.terracotta : m.ceramic,
        );
        continue;
      }
      b.push(0, y + 0.025, bz + 0.17, 0);
      books(b, xa, xb, 0, 0, 0.24, 300 + s * 7 + c, 0.36);
      b.pop();
    }
  });
  plant(b, { x: (bx0 + bx1) / 2 + 0.2, y: L + bh, z: bz + 0.17 }, "snake", m.potWhite, 0.7, 12);

  // ---- sofa facing the gallery, coffee table, rug
  const rugTex = kilim(93, ["#3f6463", "#e9dcc4", "#f3ece0", "#c9a25c"]);
  ctx.disposables.push(rugTex);
  rug(b, rugTex, 8.45, L, 1.75, 2.6, 2.2);
  sofa(b, { x: 9.55, y: L, z: 1.7, rot: -Math.PI / 2 }, { w: 2.2, d: 0.92, fabric: m.sofaTeal, cushions: [m.cushionMustard, m.linen] });
  coffeeTable(b, { x: 8.35, y: L, z: 1.7, rot: Math.PI / 2 }, 1.05, 0.6);
  vessel(
    b,
    8.35,
    L + 0.42,
    1.45,
    [
      [0, 0],
      [0.07, 0],
      [0.09, 0.05],
      [0.1, 0.06],
    ],
    m.ceramicDark,
  );
  b.push(8.4, L + 0.42, 1.95, 0.4);
  books(b, -0.12, 0.12, 0, 0, 0.18, 77, 0.2);
  b.pop();
  // reading corner by the window
  armchair(b, { x: 7.55, y: L, z: 3.55, rot: Math.PI * 0.78 }, m.sofaWarm);
  sideTable(b, { x: 7.05, y: L, z: 3.85 }, 0.5);
  floorLamp(b, { x: 8.2, y: L, z: 3.95 }, lampShade, ctx.glow);
  plant(b, { x: 9.25, y: L, z: 3.98 }, "fig", m.terracotta, 1.0, 21);
  plant(b, { x: 7.05, y: L, z: -0.2 }, "palm", m.potCharcoal, 1.1, 22);
  curtains(b, "x", HOUSE.z1 + 0.1, -1, 7.3, 9.7, L, L + 2.35);
  // guitar on a stand
  b.push(10.45, L, 0.25, -0.5);
  b.rbox(0.36, 0.46, 0.09, 0.16, m.walnut, 0, 0.42, 0, { seg: 5 });
  b.rbox(0.3, 0.36, 0.092, 0.13, m.walnut, 0, 0.76, 0, { seg: 5 });
  b.cyl(0.055, 0.055, 0.095, m.plasticBlack, 0, 0.6, 0, { rotX: Math.PI / 2, seg: 20 });
  b.box(0.05, 0.62, 0.03, m.walnut, 0, 1.22, 0);
  b.box(0.08, 0.16, 0.035, m.plasticBlack, 0, 1.6, 0);
  b.box(0.12, 0.1, 0.1, m.blackMetal, 0, 0.05, 0.08);
  b.pop();
  b.collide(10.25, 0.05, 10.65, 0.45, L, L + 1.6);

  // ---- wayfinding at the stair landing
  // facing whoever arrives from below; flight A to the roof is on their left
  const sign = signTexture(["ROOFTOP"], "←", ctx.fonts.sans);
  const signMat = new MeshStandardMaterial({ map: sign, roughness: 0.6 });
  ctx.disposables.push(sign, signMat);
  b.mesh(new PlaneGeometry(0.42, 0.28), signMat, (STAIR.B0 + STAIR.B1) / 2, L + 1.55, HOUSE.z1 - 0.004, { rotY: Math.PI, cast: false, keepUV: true });

  for (const [x, z] of [
    [8.0, 0.9],
    [8.0, 3.0],
    [9.9, 2.0],
  ]) {
    ceilingLight(b, x, C, z, ctx.glow, 0.2);
  }
  ceilingLight(b, 12.0, C, 3.7, ctx.glow, 0.18);
  ctx.light(8.6, C - 0.4, 1.9, 7, 7);
  b.end();
}
