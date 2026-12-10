import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  SphereGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { NavWorld } from "../explore/Nav";
import type { HouseMaterials } from "./materials";

/**
 * Small modelling toolkit for the house.
 *
 * Every room is modelled with boxes, cylinders and lathes, then `end()`
 * merges its static meshes by material, so a furnished room costs a handful
 * of draw calls. Coordinates are world metres unless a `push()` transform
 * is active. Walls register colliders and contact-shadow strips on their own.
 */

export interface PartOpts {
  cast?: boolean;
  receive?: boolean;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  /** Vertex colour for `tinted` materials. */
  color?: string;
  /** Add a collider from the part's footprint. `true` uses the part's own height range. */
  collide?: boolean;
  /** Keep the geometry's own UVs instead of world-mapped ones. */
  keepUV?: boolean;
}

export interface Opening {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

export interface WallSpec {
  /** "x": the wall runs along x at z = `at`; "z": along z at x = `at`. */
  axis: "x" | "z";
  at: number;
  from: number;
  to: number;
  thickness: number;
  y0: number;
  y1: number;
  /** Face materials on the negative and positive side of the wall. */
  neg: Material;
  pos: Material;
  openings?: Opening[];
  /** Contact shadows along the floor/ceiling on each side (true by default). */
  aoNeg?: boolean;
  aoPos?: boolean;
  /** Draw the ceiling strip (off for parapets and open-topped walls). */
  aoTop?: boolean;
  cast?: boolean;
  /** Skirting boards along the floor on each side. */
  skirtNeg?: Material;
  skirtPos?: Material;
}

const tmpBox = new Box3();
const tmpColor = new Color();

export class Builder {
  private readonly stack: Group[] = [];
  private readonly stripGeos: BufferGeometry[] = [];
  private readonly blobGeos: BufferGeometry[] = [];
  /** Geometries used by meshes that are not merged (doors). They must survive baking. */
  private readonly keepGeometries = new Set<BufferGeometry>();

  constructor(
    readonly root: Group,
    readonly nav: NavWorld,
    readonly m: HouseMaterials,
  ) {}

  get parent(): Group {
    return this.stack[this.stack.length - 1] ?? this.root;
  }

  /** Start a room. Everything until `end()` is merged together. */
  begin(name: string) {
    const g = new Group();
    g.name = name;
    this.root.add(g);
    this.stack.push(g);
    return g;
  }

  end() {
    const g = this.stack.pop();
    if (g) bake(g, this.keepGeometries);
  }

  /** Nested transform (e.g. a chair turned to face the table). */
  push(x: number, y: number, z: number, rotY = 0) {
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.parent.add(g);
    this.stack.push(g);
    return g;
  }

  pop() {
    this.stack.pop();
  }

  add<T extends Object3D>(o: T): T {
    this.parent.add(o);
    return o;
  }

  /** Marks a subtree as animated: it is never merged. */
  keep(o: Object3D) {
    o.userData.dynamic = true;
    o.traverse((c) => {
      if (c instanceof Mesh) this.keepGeometries.add(c.geometry);
    });
    return o;
  }

  mesh(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, o: PartOpts = {}) {
    if (o.color) paint(geometry, o.color);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(o.rotX ?? 0, o.rotY ?? 0, o.rotZ ?? 0);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = o.receive ?? true;
    if (o.keepUV) mesh.userData.keepUV = true;
    this.parent.add(mesh);
    if (o.collide) {
      mesh.updateWorldMatrix(true, false);
      tmpBox.setFromObject(mesh);
      this.nav.box(tmpBox.min.x, tmpBox.min.z, tmpBox.max.x, tmpBox.max.z, tmpBox.min.y, tmpBox.max.y);
    }
    return mesh;
  }

  box(w: number, h: number, d: number, material: Material, x: number, y: number, z: number, o?: PartOpts) {
    return this.mesh(new BoxGeometry(w, h, d), material, x, y, z, o);
  }

  /** Box between two corners. */
  span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, material: Material, o?: PartOpts) {
    return this.box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o);
  }

  rbox(w: number, h: number, d: number, r: number, material: Material, x: number, y: number, z: number, o?: PartOpts & { seg?: number }) {
    const radius = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    return this.mesh(new RoundedBoxGeometry(w, h, d, o?.seg ?? 3, Math.max(0.001, radius)), material, x, y, z, o);
  }

  cyl(rTop: number, rBottom: number, h: number, material: Material, x: number, y: number, z: number, o?: PartOpts & { seg?: number }) {
    return this.mesh(new CylinderGeometry(rTop, rBottom, h, o?.seg ?? 20), material, x, y, z, o);
  }

  sphere(r: number, material: Material, x: number, y: number, z: number, o?: PartOpts & { sx?: number; sy?: number; sz?: number; seg?: number }) {
    const seg = o?.seg ?? 16;
    const g = new SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
    if (o?.sx || o?.sy || o?.sz) g.scale(o?.sx ?? 1, o?.sy ?? 1, o?.sz ?? 1);
    return this.mesh(g, material, x, y, z, o);
  }

  collide(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) {
    this.nav.box(x0, z0, x1, z1, y0, y1);
  }

  /** Soft contact shadow on a floor, centred at (x, z), for a footprint of w x d. */
  blob(x: number, z: number, w: number, d: number, y: number, strength = 0.75, rotY = 0) {
    const pad = 0.22;
    const hw = (w + pad * 2) / 2;
    const hd = (d + pad * 2) / 2;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const pt = (lx: number, lz: number) => [x + lx * c + lz * s, y + 0.004, z - lx * s + lz * c];
    const p = [pt(-hw, -hd), pt(hw, -hd), pt(hw, hd), pt(-hw, hd)];
    this.blobGeos.push(quad(p, [0, 0, 1, 0, 1, 1, 0, 1], strength));
  }

  /**
   * Contact shadow strip: `a`-`b` is the dark edge, `out` the vector to the
   * light edge. Used along wall bases and ceilings.
   */
  strip(a: [number, number, number], b: [number, number, number], out: [number, number, number], strength = 1) {
    const p = [a, b, [b[0] + out[0], b[1] + out[1], b[2] + out[2]], [a[0] + out[0], a[1] + out[1], a[2] + out[2]]];
    this.stripGeos.push(quad(p, [0, 0, 0, 1, 1, 1, 1, 0], strength));
  }

  /** Strips where a wall face meets the floor (and the ceiling). `n` points into the room. */
  private faceStrips(axis: "x" | "z", face: number, from: number, to: number, n: number, y0: number, y1: number, bottom: boolean, top: boolean) {
    const w = 0.34;
    const h = 0.32;
    const e = 0.003 * n;
    if (axis === "x") {
      const z = face + e;
      if (bottom) {
        this.strip([from, y0, z], [to, y0, z], [0, 0, w * n]);
        this.strip([from, y0, z], [to, y0, z], [0, h, 0], 0.8);
      }
      if (top) {
        this.strip([from, y1, z], [to, y1, z], [0, 0, w * n], 0.7);
        this.strip([from, y1, z], [to, y1, z], [0, -h, 0], 0.6);
      }
    } else {
      const x = face + e;
      if (bottom) {
        this.strip([x, y0, from], [x, y0, to], [w * n, 0, 0]);
        this.strip([x, y0, from], [x, y0, to], [0, h, 0], 0.8);
      }
      if (top) {
        this.strip([x, y1, from], [x, y1, to], [w * n, 0, 0], 0.7);
        this.strip([x, y1, from], [x, y1, to], [0, -h, 0], 0.6);
      }
    }
  }

  /** A straight wall with door and window openings, split into its two faces. */
  wall(s: WallSpec) {
    const openings = [...(s.openings ?? [])].sort((a, b) => a.from - b.from);
    const pieces: Array<{ a0: number; a1: number; y0: number; y1: number }> = [];
    let cursor = s.from;
    for (const o of openings) {
      if (o.from > cursor) pieces.push({ a0: cursor, a1: o.from, y0: s.y0, y1: s.y1 });
      if (o.bottom > s.y0) pieces.push({ a0: o.from, a1: o.to, y0: s.y0, y1: o.bottom });
      if (o.top < s.y1) pieces.push({ a0: o.from, a1: o.to, y0: o.top, y1: s.y1 });
      cursor = Math.max(cursor, o.to);
    }
    if (cursor < s.to) pieces.push({ a0: cursor, a1: s.to, y0: s.y0, y1: s.y1 });

    const t = s.thickness;
    const cast = s.cast ?? true;
    for (const p of pieces) {
      const len = p.a1 - p.a0;
      const h = p.y1 - p.y0;
      if (len < 1e-3 || h < 1e-3) continue;
      const mid = (p.a0 + p.a1) / 2;
      const y = (p.y0 + p.y1) / 2;
      const halves: Array<[Material, number]> =
        s.neg === s.pos
          ? [[s.neg, 0]]
          : [
              [s.neg, -t / 4],
              [s.pos, t / 4],
            ];
      for (const [mat, off] of halves) {
        const depth = s.neg === s.pos ? t : t / 2;
        if (s.axis === "x") this.box(len, h, depth, mat, mid, y, s.at + off, { cast });
        else this.box(depth, h, len, mat, s.at + off, y, mid, { cast });
      }
      if (s.axis === "x") this.nav.box(p.a0, s.at - t / 2, p.a1, s.at + t / 2, p.y0, p.y1, true);
      else this.nav.box(s.at - t / 2, p.a0, s.at + t / 2, p.a1, p.y0, p.y1, true);
      const bottom = p.y0 === s.y0;
      const top = p.y1 === s.y1 && s.aoTop !== false;
      if (bottom) {
        const sk = 0.09;
        const st = 0.014;
        for (const [mat, face, n] of [
          [s.skirtNeg, s.at - t / 2, -1],
          [s.skirtPos, s.at + t / 2, 1],
        ] as const) {
          if (!mat) continue;
          const c = face + (n * st) / 2;
          if (s.axis === "x") this.box(len, sk, st, mat, mid, s.y0 + sk / 2, c, { cast: false });
          else this.box(st, sk, len, mat, c, s.y0 + sk / 2, mid, { cast: false });
        }
      }
      if (s.aoNeg !== false) this.faceStrips(s.axis, s.at - t / 2, p.a0, p.a1, -1, s.y0, s.y1, bottom, top);
      if (s.aoPos !== false) this.faceStrips(s.axis, s.at + t / 2, p.a0, p.a1, 1, s.y0, s.y1, bottom, top);
    }
  }

  /** Merges every contact-shadow decal into two meshes. Call once, last. */
  finishDecals() {
    const out: Mesh[] = [];
    for (const [geos, mat] of [
      [this.stripGeos, this.m.aoStrip],
      [this.blobGeos, this.m.aoBlob],
    ] as const) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new Mesh(merged, mat);
      mesh.name = mat === this.m.aoStrip ? "ao-strips" : "ao-blobs";
      mesh.renderOrder = 1;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.root.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}

/** A flat quad with explicit UVs and an alpha per vertex in an RGBA colour attribute. */
function quad(p: number[][], uv: number[], alpha: number) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p.flat(), 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new Float32BufferAttribute([1, 1, 1, alpha, 1, 1, 1, alpha, 1, 1, 1, alpha, 1, 1, 1, alpha], 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

function paint(g: BufferGeometry, hex: string) {
  tmpColor.set(hex);
  const n = g.getAttribute("position").count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tmpColor.toArray(colors, i * 3);
  g.setAttribute("color", new BufferAttribute(colors, 3));
}

const _m = new Matrix4();
const _inv = new Matrix4();
const _n = new Vector3();
const _p = new Vector3();

/** World-scale box mapping: each face picks the plane of its dominant normal axis. */
function worldUV(g: BufferGeometry, scale: number) {
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    _p.fromBufferAttribute(pos, i);
    _n.fromBufferAttribute(nor, i);
    const ax = Math.abs(_n.x);
    const ay = Math.abs(_n.y);
    const az = Math.abs(_n.z);
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = _p.x;
      v = _p.z;
    } else if (ax >= az) {
      u = _p.z;
      v = _p.y;
    } else {
      u = _p.x;
      v = _p.y;
    }
    uv[i * 2] = u / scale;
    uv[i * 2 + 1] = v / scale;
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
}

/**
 * Replaces the static meshes under `group` with one merged mesh per
 * (material, shadow flags). Animated subtrees (`userData.dynamic`) stay.
 */
export function bake(group: Group, keep: Set<BufferGeometry>) {
  group.updateMatrixWorld(true);
  _inv.copy(group.matrixWorld).invert();
  const buckets = new Map<string, { material: Material; cast: boolean; receive: boolean; geos: BufferGeometry[]; colorSize: number }>();
  const baked: Mesh[] = [];

  const visit = (o: Object3D) => {
    if (o.userData.dynamic) return;
    if (o instanceof Mesh && !(o as Mesh & { isInstancedMesh?: boolean }).isInstancedMesh && !Array.isArray(o.material)) {
      const material = o.material as Material;
      const g = o.geometry.clone();
      _m.multiplyMatrices(_inv, o.matrixWorld);
      g.applyMatrix4(_m);
      for (const name of Object.keys(g.attributes)) {
        if (name !== "position" && name !== "normal" && name !== "uv" && name !== "color") g.deleteAttribute(name);
      }
      if (!g.getAttribute("normal")) g.computeVertexNormals();
      const uvScale = material.userData.uvScale as number | undefined;
      if (uvScale && !o.userData.keepUV) worldUV(g, uvScale);
      if (!g.getAttribute("uv")) g.setAttribute("uv", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2));
      const wantsColor = (material as Material & { vertexColors?: boolean }).vertexColors === true;
      if (wantsColor && !g.getAttribute("color")) paint(g, "#ffffff");
      if (!wantsColor && g.getAttribute("color")) g.deleteAttribute("color");
      const colorSize = g.getAttribute("color")?.itemSize ?? 0;
      const key = `${material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${colorSize}`;
      let b = buckets.get(key);
      if (!b) {
        b = { material, cast: o.castShadow, receive: o.receiveShadow, geos: [], colorSize };
        buckets.set(key, b);
      }
      b.geos.push(g);
      baked.push(o);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of group.children) visit(c);

  for (const m of baked) {
    m.removeFromParent();
    if (!keep.has(m.geometry)) m.geometry.dispose();
  }
  // drop transform groups that are empty now
  const prune = (o: Object3D) => {
    for (const c of [...o.children]) {
      prune(c);
      if (c.type === "Group" && c.children.length === 0 && !c.userData.dynamic) c.removeFromParent();
    }
  };
  prune(group);

  for (const b of buckets.values()) {
    let geos = b.geos;
    if (geos.some((g) => !g.index)) geos = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(geos, false);
    b.geos.forEach((g) => g.dispose());
    if (geos !== b.geos) geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new Mesh(merged, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.name = `${group.name}:${b.material.name || b.material.type}`;
    group.add(mesh);
  }
}
