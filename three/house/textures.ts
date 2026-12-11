import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import { mulberry32 } from "../core/math";
import { createCanvas, roundRect, textureQuality } from "../core/textures";

/**
 * Procedural textures for the house. Each generator draws a colour map and,
 * where the surface has relief (grout, plank gaps, stucco), a height map
 * that is turned into a normal map. Sizes are in texels at quality 1 and
 * scaled by the device tier.
 */

type Ctx = CanvasRenderingContext2D;

export interface SurfaceTextures {
  map: Texture;
  normalMap?: Texture;
  roughnessMap?: Texture;
}

function px(n: number) {
  // 768 texels for a 512 tile on desktop, 576 on phones
  return Math.max(64, Math.round(n * textureQuality.scale * 0.75));
}

function canvas(size: number, h = size) {
  const w = px(size);
  const hh = px(h);
  const { canvas, ctx } = createCanvas(w, hh);
  // drawing code works in logical units
  ctx.setTransform(w / size, 0, 0, hh / h, 0, 0);
  return { canvas, ctx, w: size, h };
}

function tex(c: HTMLCanvasElement, srgb = true, repeat = true): Texture {
  const t = new CanvasTexture(c);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = textureQuality.anisotropy;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Sobel normal map from a grey height canvas (white = high). Works at half resolution. */
function normalFromHeight(height: HTMLCanvasElement, strength: number): Texture {
  const w = Math.max(32, Math.round(height.width / 2));
  const h = Math.max(32, Math.round(height.height / 2));
  const { canvas: small, ctx } = createCanvas(w, h);
  ctx.drawImage(height, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = ctx.createImageData(w, h);
  const d = out.data;
  const at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const dy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return tex(small, false);
}

/** Soft blotches: cheap low-frequency variation for plaster, concrete and stone. */
function blotches(ctx: Ctx, w: number, h: number, rand: () => number, count: number, rgb: string, alpha: [number, number], size: [number, number]) {
  for (let i = 0; i < count; i++) {
    const r = size[0] + rand() * (size[1] - size[0]);
    const x = rand() * w;
    const y = rand() * h;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = alpha[0] + rand() * (alpha[1] - alpha[0]);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    // wrap so the texture tiles
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.restore();
      }
  }
}

function speckle(ctx: Ctx, w: number, h: number, rand: () => number, count: number, dark: number, light: number, size = 1) {
  for (let i = 0; i < count; i++) {
    const isDark = rand() > 0.5;
    ctx.fillStyle = isDark ? `rgba(0,0,0,${rand() * dark})` : `rgba(255,255,255,${rand() * light})`;
    const s = size * (0.5 + rand());
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

// ---------------------------------------------------------------------------- wood

/** Wide light-oak planks: 8 rows across the tile, staggered joints, fine grain. */
export function oakPlanks(seed = 21, tone: [number, number, number] = [192, 152, 108]): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const { canvas: hc, ctx: hctx } = canvas(S);
  const rand = mulberry32(seed);
  hctx.fillStyle = "#fff";
  hctx.fillRect(0, 0, S, S);
  const rows = 8;
  const rowH = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 300;
    while (x < S) {
      const len = 180 + rand() * 240;
      const shade = 0.86 + rand() * 0.2;
      const warm = rand() * 10;
      const plank = (ox: number) => {
        const y = r * rowH;
        const g = ctx.createLinearGradient(0, y, 0, y + rowH);
        const base = `rgb(${Math.round(tone[0] * shade + warm)}, ${Math.round(tone[1] * shade + warm * 0.4)}, ${Math.round(tone[2] * shade)})`;
        g.addColorStop(0, base);
        g.addColorStop(0.5, `rgb(${Math.round(tone[0] * shade * 0.96 + warm)}, ${Math.round(tone[1] * shade * 0.95)}, ${Math.round(tone[2] * shade * 0.93)})`);
        g.addColorStop(1, base);
        ctx.fillStyle = g;
        ctx.fillRect(x + ox, y, len, rowH);
        // grain: long, slightly wavy lines
        const lines = 7 + Math.floor(rand() * 6);
        for (let i = 0; i < lines; i++) {
          const gy = y + 3 + rand() * (rowH - 6);
          ctx.strokeStyle = `rgba(${90 + rand() * 30}, ${58 + rand() * 20}, ${32}, ${0.07 + rand() * 0.12})`;
          ctx.lineWidth = 0.6 + rand() * 1.2;
          ctx.beginPath();
          ctx.moveTo(x + ox, gy);
          const wob = (rand() - 0.5) * 6;
          ctx.bezierCurveTo(x + ox + len * 0.3, gy + wob, x + ox + len * 0.7, gy - wob, x + ox + len, gy + (rand() - 0.5) * 3);
          ctx.stroke();
        }
        // a knot now and then
        if (rand() > 0.72) {
          const kx = x + ox + 20 + rand() * (len - 40);
          const ky = y + 8 + rand() * (rowH - 16);
          for (let k = 0; k < 4; k++) {
            ctx.strokeStyle = `rgba(80, 48, 26, ${0.22 - k * 0.04})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(kx, ky, 3 + k * 3.2, 1.6 + k * 1.6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        // joints
        ctx.fillStyle = "rgba(48, 30, 16, 0.55)";
        ctx.fillRect(x + ox, y, 1.2, rowH);
        hctx.fillStyle = "#000";
        hctx.fillRect(x + ox, y, 1.4, rowH);
      };
      plank(0);
      if (x + len > S) plank(-S);
      x += len;
    }
    ctx.fillStyle = "rgba(48, 30, 16, 0.5)";
    ctx.fillRect(0, r * rowH, S, 1.2);
    ctx.fillStyle = "rgba(255, 240, 220, 0.08)";
    ctx.fillRect(0, r * rowH + 1.2, S, 1);
    hctx.fillStyle = "#000";
    hctx.fillRect(0, r * rowH, S, 1.4);
  }
  speckle(ctx, S, S, rand, 1800, 0.05, 0.03);
  return { map: tex(c), normalMap: normalFromHeight(hc, 2.2) };
}

/** Continuous furniture grain (no plank joints). */
export function woodGrain(seed: number, light: [number, number, number], dark: [number, number, number]): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const rand = mulberry32(seed);
  const rgb = (k: number) =>
    `rgb(${Math.round(light[0] + (dark[0] - light[0]) * k)}, ${Math.round(light[1] + (dark[1] - light[1]) * k)}, ${Math.round(light[2] + (dark[2] - light[2]) * k)})`;
  ctx.fillStyle = rgb(0.35);
  ctx.fillRect(0, 0, S, S);
  // bands of slightly different tone
  for (let y = 0; y < S; y += 2) {
    const k = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(y * 0.045 + Math.sin(y * 0.011) * 3)) + rand() * 0.12;
    ctx.fillStyle = rgb(k);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, y, S, 2);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 70; i++) {
    const y = rand() * S;
    ctx.strokeStyle = `rgba(${dark[0] * 0.7}, ${dark[1] * 0.7}, ${dark[2] * 0.7}, ${0.08 + rand() * 0.16})`;
    ctx.lineWidth = 0.5 + rand() * 1.3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const a = (rand() - 0.5) * 10;
    ctx.bezierCurveTo(S * 0.33, y + a, S * 0.66, y - a, S, y);
    ctx.stroke();
  }
  speckle(ctx, S, S, rand, 900, 0.05, 0.03);
  return { map: tex(c) };
}

// ---------------------------------------------------------------------------- tiles

interface TileOptions {
  seed: number;
  cols: number;
  rows: number;
  /** Logical texels across. */
  size?: number;
  base: [number, number, number];
  vary: number;
  grout: string;
  groutWidth: number;
  /** Running bond: every other row shifts by half a tile. */
  offset?: boolean;
  veins?: number;
  speck?: number;
  /** Glazed tiles get a soft highlight gradient. */
  glaze?: boolean;
  /** Height-map bevel width; 0 for flat-laid stone. */
  bevel?: number;
  normal?: number;
  weather?: number;
}

export function tiles(o: TileOptions): SurfaceTextures {
  const S = o.size ?? 512;
  const { canvas: c, ctx } = canvas(S);
  const { canvas: hc, ctx: hctx } = canvas(S);
  const rand = mulberry32(o.seed);
  ctx.fillStyle = o.grout;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = "#000";
  hctx.fillRect(0, 0, S, S);
  const tw = S / o.cols;
  const th = S / o.rows;
  const gw = o.groutWidth;
  for (let r = 0; r < o.rows; r++) {
    const shift = o.offset && r % 2 ? tw / 2 : 0;
    for (let col = -1; col < o.cols; col++) {
      const x = col * tw + shift;
      if (x + tw < 0 || x > S) continue;
      const y = r * th;
      const k = 1 + (rand() - 0.5) * o.vary;
      const fill = `rgb(${Math.round(o.base[0] * k)}, ${Math.round(o.base[1] * k)}, ${Math.round(o.base[2] * k)})`;
      const draw = (ox: number) => {
        const x0 = x + ox + gw / 2;
        const y0 = y + gw / 2;
        const w = tw - gw;
        const h = th - gw;
        ctx.fillStyle = fill;
        roundRect(ctx, x0, y0, w, h, Math.min(2.5, gw));
        ctx.fill();
        if (o.glaze) {
          const g = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
          g.addColorStop(0, "rgba(255,255,255,0.10)");
          g.addColorStop(0.5, "rgba(255,255,255,0)");
          g.addColorStop(1, "rgba(0,0,0,0.05)");
          ctx.fillStyle = g;
          ctx.fill();
        }
        // relief
        const bevel = o.bevel ?? 3;
        hctx.fillStyle = "#fff";
        if (bevel > 0) {
          for (let b = 0; b < bevel; b++) {
            const v = Math.round(110 + (145 * (b + 1)) / bevel);
            hctx.fillStyle = `rgb(${v},${v},${v})`;
            roundRect(hctx, x0 + b, y0 + b, w - 2 * b, h - 2 * b, 2);
            hctx.fill();
          }
        } else {
          hctx.fillRect(x0, y0, w, h);
        }
      };
      draw(0);
      if (x + tw > S) draw(-S);
    }
  }
  // marble veins across tiles (then clipped by the grout lines drawn again)
  if (o.veins) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (let i = 0; i < o.veins; i++) {
      let x = rand() * S;
      let y = rand() * S;
      ctx.strokeStyle = `rgba(${150 + rand() * 40}, ${150 + rand() * 40}, ${155 + rand() * 40}, ${0.35 + rand() * 0.4})`;
      ctx.lineWidth = 0.6 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const ang = rand() * Math.PI;
      for (let s = 0; s < 14; s++) {
        x += Math.cos(ang + (rand() - 0.5) * 1.4) * 22;
        y += Math.sin(ang + (rand() - 0.5) * 1.4) * 22;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (o.weather) blotches(ctx, S, S, rand, o.weather, "60,45,30", [0.04, 0.12], [10, 40]);
  if (o.speck) speckle(ctx, S, S, rand, o.speck, 0.12, 0.08, 1.2);
  // grout on top again so veins and speckles don't cross it
  ctx.fillStyle = o.grout;
  for (let r = 0; r < o.rows; r++) {
    const shift = o.offset && r % 2 ? tw / 2 : 0;
    ctx.fillRect(0, r * th - gw / 2, S, gw);
    for (let col = -1; col <= o.cols; col++) {
      const x = col * tw + shift;
      ctx.fillRect(x - gw / 2, r * th, gw, th);
    }
  }
  return { map: tex(c), normalMap: normalFromHeight(hc, o.normal ?? 3) };
}

// ---------------------------------------------------------------------------- plaster & stone

/** Neutral off-white plaster; tint it with the material colour. */
export function plaster(seed = 31, strength = 1): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const { canvas: hc, ctx: hctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#eeebe6";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 60, "120,110,100", [0.02 * strength, 0.06 * strength], [30, 120]);
  blotches(ctx, S, S, rand, 40, "255,255,255", [0.04, 0.1], [20, 80]);
  speckle(ctx, S, S, rand, 2500, 0.035 * strength, 0.05);
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, S, S);
  blotches(hctx, S, S, rand, 120, "255,255,255", [0.05, 0.14], [3, 14]);
  blotches(hctx, S, S, rand, 120, "0,0,0", [0.05, 0.12], [3, 12]);
  return { map: tex(c), normalMap: normalFromHeight(hc, 1.2 * strength) };
}

/** Exterior render: coarser than interior plaster, with weathering near the base of the texture. */
export function stucco(seed = 41): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const { canvas: hc, ctx: hctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#efe6d6";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 90, "150,120,90", [0.03, 0.09], [30, 140]);
  blotches(ctx, S, S, rand, 50, "255,255,255", [0.05, 0.12], [20, 90]);
  speckle(ctx, S, S, rand, 7000, 0.1, 0.08, 1.4);
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, S, S);
  speckle(hctx, S, S, rand, 14000, 0.6, 0.6, 2);
  return { map: tex(c), normalMap: normalFromHeight(hc, 2.6) };
}

export function concrete(seed = 51): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const { canvas: hc, ctx: hctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#b9b5ae";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 120, "70,65,60", [0.04, 0.12], [20, 110]);
  blotches(ctx, S, S, rand, 60, "255,255,255", [0.04, 0.1], [20, 80]);
  speckle(ctx, S, S, rand, 6000, 0.16, 0.1, 1.3);
  // a few air holes
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(40,38,35,${0.2 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.arc(rand() * S, rand() * S, 0.6 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, S, S);
  speckle(hctx, S, S, rand, 9000, 0.5, 0.5, 1.6);
  return { map: tex(c), normalMap: normalFromHeight(hc, 1.8) };
}

/** Veined white quartz for worktops and the vanity. */
export function marble(seed = 61): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#f2f0ec";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 40, "190,185,180", [0.05, 0.15], [40, 140]);
  ctx.save();
  ctx.shadowColor = "rgba(120,120,125,0.4)";
  ctx.shadowBlur = 6;
  for (let i = 0; i < 18; i++) {
    let x = rand() * S;
    let y = rand() * S;
    ctx.strokeStyle = `rgba(${120 + rand() * 50}, ${120 + rand() * 50}, ${128 + rand() * 50}, ${0.25 + rand() * 0.45})`;
    ctx.lineWidth = 0.4 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const ang = -0.4 + rand() * 0.8;
    for (let s = 0; s < 24; s++) {
      x += Math.cos(ang + (rand() - 0.5) * 1.2) * 26;
      y += Math.sin(ang + (rand() - 0.5) * 1.2) * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  speckle(ctx, S, S, rand, 1500, 0.05, 0.05);
  return { map: tex(c) };
}

// ---------------------------------------------------------------------------- outdoors

export function grass(seed = 71): SurfaceTextures {
  const S = 512;
  const { canvas: c, ctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#5d7f37";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 70, "40,70,20", [0.1, 0.25], [30, 120]);
  blotches(ctx, S, S, rand, 50, "150,170,70", [0.08, 0.2], [30, 100]);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const g = 90 + rand() * 80;
    ctx.strokeStyle = `rgba(${g * 0.55}, ${g}, ${g * 0.3}, ${0.25 + rand() * 0.35})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - 2 - rand() * 4);
    ctx.stroke();
  }
  return { map: tex(c) };
}

export function asphalt(seed = 81): SurfaceTextures {
  const S = 256;
  const { canvas: c, ctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#3d3f42";
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, S, S, rand, 40, "20,20,22", [0.08, 0.2], [20, 70]);
  speckle(ctx, S, S, rand, 6000, 0.3, 0.12, 1.2);
  return { map: tex(c) };
}

// ---------------------------------------------------------------------------- textiles

/** A flat-woven kilim: terracotta, indigo and cream diamonds with a border. */
export function kilim(seed = 91, colors = ["#b0553a", "#2f3f63", "#e9dcc4", "#d39a45"]): Texture {
  const W = 512;
  const H = 360;
  const { canvas: c, ctx } = canvas(W, H);
  const rand = mulberry32(seed);
  ctx.fillStyle = colors[2];
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = colors[0];
  ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.fillStyle = colors[2];
  ctx.fillRect(30, 30, W - 60, H - 60);
  ctx.fillStyle = colors[1];
  ctx.fillRect(40, 40, W - 80, H - 80);
  const cell = 64;
  for (let y = 40 + cell / 2; y < H - 40; y += cell) {
    for (let x = 40 + cell / 2; x < W - 40; x += cell) {
      const s = cell * 0.42;
      ctx.fillStyle = colors[(Math.round(x / cell) + Math.round(y / cell)) % 2 ? 0 : 3];
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colors[2];
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.4);
      ctx.lineTo(x + s * 0.4, y);
      ctx.lineTo(x, y + s * 0.4);
      ctx.lineTo(x - s * 0.4, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // woven texture: fine horizontal lines and fibre noise
  for (let y = 0; y < H; y += 2) {
    ctx.fillStyle = `rgba(0,0,0,${0.04 + rand() * 0.04})`;
    ctx.fillRect(0, y, W, 1);
  }
  speckle(ctx, W, H, rand, 5000, 0.1, 0.08);
  return tex(c, true, false);
}

/** Cream rug with a thin border, for the bedroom. */
export function plainRug(seed = 101, base = "#e8e0d2", line = "#b9ab94"): Texture {
  const W = 512;
  const H = 360;
  const { canvas: c, ctx } = canvas(W, H);
  const rand = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = line;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  speckle(ctx, W, H, rand, 9000, 0.08, 0.1, 1.5);
  return tex(c, true, false);
}

/** Rope weave for the charpai. */
export function weave(seed = 111): Texture {
  const S = 256;
  const { canvas: c, ctx } = canvas(S);
  const rand = mulberry32(seed);
  ctx.fillStyle = "#8a6a44";
  ctx.fillRect(0, 0, S, S);
  const step = 16;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const over = ((x + y) / step) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, over ? x + step : x, over ? y : y + step);
      g.addColorStop(0, "#c9a777");
      g.addColorStop(0.5, "#e3c697");
      g.addColorStop(1, "#b08c5c");
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  speckle(ctx, S, S, rand, 1500, 0.12, 0.08);
  return tex(c);
}

/** Monocrystalline cells: dark blue squares, silver bus bars and an aluminium frame. */
export function solarCells(): Texture {
  const W = 256;
  const H = 420;
  const { canvas: c, ctx } = canvas(W, H);
  ctx.fillStyle = "#c9ced6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#e6e9ee";
  ctx.fillRect(6, 6, W - 12, H - 12);
  const cols = 6;
  const rows = 10;
  const cw = (W - 20) / cols;
  const ch = (H - 20) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = 10 + col * cw;
      const y = 10 + r * ch;
      const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
      g.addColorStop(0, "#1b2a4a");
      g.addColorStop(1, "#0f1830");
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      ctx.fillStyle = "rgba(200,210,230,0.35)";
      ctx.fillRect(x + cw * 0.33, y + 1, 0.8, ch - 2);
      ctx.fillRect(x + cw * 0.66, y + 1, 0.8, ch - 2);
    }
  }
  return tex(c, true, false);
}

/** Abstract canvas prints for the walls, drawn in the brand palette and warm neutrals. */
export function abstractArt(seed: number, palette: string[], w = 360, h = 480): Texture {
  const { canvas: c, ctx } = canvas(w, h);
  const rand = mulberry32(seed);
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, w, h);
  const kind = seed % 3;
  if (kind === 0) {
    // arches
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = palette[1 + (i % (palette.length - 1))];
      const cx = w * (0.25 + rand() * 0.5);
      const cy = h * (0.45 + rand() * 0.4);
      const r = w * (0.18 + rand() * 0.25);
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI, 0);
      ctx.lineTo(cx + r, h);
      ctx.lineTo(cx - r, h);
      ctx.closePath();
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
  } else if (kind === 1) {
    // sun and horizon
    ctx.fillStyle = palette[1];
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = palette[2];
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette[3] ?? palette[1];
    ctx.fillRect(0, h * 0.74, w, h * 0.06);
  } else {
    // brush strokes
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = palette[1 + Math.floor(rand() * (palette.length - 1))];
      ctx.lineWidth = 10 + rand() * 30;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      const y = rand() * h;
      ctx.moveTo(rand() * w * 0.3, y);
      ctx.quadraticCurveTo(w * 0.5, y + (rand() - 0.5) * 120, w * (0.7 + rand() * 0.3), y + (rand() - 0.5) * 80);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // canvas tooth
  speckle(ctx, w, h, rand, 3000, 0.06, 0.06);
  return tex(c, true, false);
}

// ---------------------------------------------------------------------------- contact shadows

/** Linear falloff from opaque (u = 0) to clear (u = 1), used for the wall/floor ambient-occlusion strips. */
export function aoStripTexture(): Texture {
  const { canvas: c, ctx } = createCanvas(64, 4);
  const img = ctx.createImageData(64, 4);
  for (let x = 0; x < 64; x++) {
    const t = x / 63;
    const a = Math.pow(1 - t, 2.2);
    for (let y = 0; y < 4; y++) {
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  return t;
}

/** Soft rounded-rectangle shadow for under furniture. */
export function aoBlobTexture(): Texture {
  const S = 128;
  const { canvas: c, ctx } = createCanvas(S, S);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // distance outside an inner rectangle, normalised to the margin
      const dx = Math.max(0, Math.abs(x + 0.5 - S / 2) - S * 0.3) / (S * 0.2);
      const dy = Math.max(0, Math.abs(y + 0.5 - S / 2) - S * 0.3) / (S * 0.2);
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - d, 2) * (0.75 + 0.25 * (1 - Math.min(1, Math.hypot(x / S - 0.5, y / S - 0.5) * 2)));
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  return t;
}
