import { Box3, Ray, Vector3 } from "three";

/**
 * Walkable space for first-person exploration.
 *
 * - Colliders are vertical prisms: an axis-aligned (or rotated, for doors)
 *   rectangle on the floor plan plus a height range. The player is a circle
 *   on the plan with a height range, so a low table blocks you but a
 *   ceiling beam above your head does not.
 * - Surfaces are what you stand on: flat rectangles (floors, landings) and
 *   ramps (stair flights). The steps are drawn as real geometry; the ramp
 *   under them keeps walking smooth.
 */

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y0: number;
  y1: number;
  /** Walls block the interaction ray; furniture does not. */
  wall?: boolean;
}

/** A rotated rectangle (door leaves, the office chair). Updated in place. */
export interface DynamicCollider {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  /** Rotation about +y in radians (three.js convention). */
  angle: number;
  y0: number;
  y1: number;
  enabled: boolean;
}

export interface Surface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Flat height, or a ramp from `y0` to `y1` along `axis` between `from` and `to`. */
  y: number;
  ramp?: { axis: "x" | "z"; from: number; to: number; y0: number; y1: number };
}

/** The player's body above the feet: steps lower than STEP are walked over. */
export const STEP = 0.38;
export const BODY_TOP = 1.8;
/** Larger drops are treated as an edge (no falling into the stairwell). */
export const MAX_DROP = 0.45;

export class NavWorld {
  readonly colliders: Collider[] = [];
  readonly dynamic: DynamicCollider[] = [];
  readonly surfaces: Surface[] = [];
  private wallBoxes: Box3[] | null = null;

  addCollider(c: Collider) {
    if (c.maxX - c.minX < 1e-4 || c.maxZ - c.minZ < 1e-4) return;
    this.colliders.push(c);
    this.wallBoxes = null;
  }

  /** Axis-aligned box from two corners, inclusive of a height range. */
  box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, wall = false) {
    this.addCollider({
      minX: Math.min(x0, x1),
      maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1),
      maxZ: Math.max(z0, z1),
      y0,
      y1,
      wall,
    });
  }

  addDynamic(c: DynamicCollider) {
    this.dynamic.push(c);
    return c;
  }

  floor(x0: number, z0: number, x1: number, z1: number, y: number) {
    this.surfaces.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), y });
  }

  ramp(x0: number, z0: number, x1: number, z1: number, axis: "x" | "z", from: number, to: number, y0: number, y1: number) {
    this.surfaces.push({
      minX: Math.min(x0, x1),
      maxX: Math.max(x0, x1),
      minZ: Math.min(z0, z1),
      maxZ: Math.max(z0, z1),
      y: Math.max(y0, y1),
      ramp: { axis, from, to, y0, y1 },
    });
  }

  /** Highest surface under (x, z) that is not above `maxY`, or null if there is none. */
  groundAt(x: number, z: number, maxY: number): number | null {
    let best: number | null = null;
    for (const s of this.surfaces) {
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      let y = s.y;
      if (s.ramp) {
        const r = s.ramp;
        const c = r.axis === "x" ? x : z;
        const t = Math.min(1, Math.max(0, (c - r.from) / (r.to - r.from)));
        y = r.y0 + (r.y1 - r.y0) * t;
      }
      if (y <= maxY + 1e-4 && (best === null || y > best)) best = y;
    }
    return best;
  }

  /**
   * Pushes a circle at (p.x, p.z) out of every collider that overlaps the
   * body between `feet + STEP` and `feet + BODY_TOP`. Mutates `p`.
   */
  resolve(p: Vector3, radius: number, feet: number) {
    const lo = feet + STEP;
    const hi = feet + BODY_TOP;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.colliders) {
        if (c.y1 <= lo || c.y0 >= hi) continue;
        if (p.x < c.minX - radius || p.x > c.maxX + radius || p.z < c.minZ - radius || p.z > c.maxZ + radius) continue;
        if (pushOut(p, c.minX, c.maxX, c.minZ, c.maxZ, radius)) moved = true;
      }
      for (const d of this.dynamic) {
        if (!d.enabled || d.y1 <= lo || d.y0 >= hi) continue;
        // into the rectangle's frame
        const cos = Math.cos(d.angle);
        const sin = Math.sin(d.angle);
        const dx = p.x - d.cx;
        const dz = p.z - d.cz;
        // world -> local is a rotation by -angle (three.js rotates +x towards -z)
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const reach = Math.max(d.hx, d.hz) + radius;
        if (Math.abs(lx) > reach || Math.abs(lz) > reach) continue;
        tmp.set(lx, 0, lz);
        if (pushOut(tmp, -d.hx, d.hx, -d.hz, d.hz, radius)) {
          moved = true;
          // local -> world
          p.x = d.cx + tmp.x * cos + tmp.z * sin;
          p.z = d.cz - tmp.x * sin + tmp.z * cos;
        }
      }
      if (!moved) break;
    }
  }

  /** True if the circle at (x, z) overlaps something at this height. */
  blocked(x: number, z: number, radius: number, feet: number) {
    tmp2.set(x, 0, z);
    this.resolve(tmp2, radius, feet);
    return Math.abs(tmp2.x - x) > 1e-3 || Math.abs(tmp2.z - z) > 1e-3;
  }

  /** Distance along the ray to the nearest wall, for line-of-sight checks. */
  wallDistance(ray: Ray, max: number) {
    if (!this.wallBoxes) {
      this.wallBoxes = this.colliders.filter((c) => c.wall).map((c) => new Box3(new Vector3(c.minX, c.y0, c.minZ), new Vector3(c.maxX, c.y1, c.maxZ)));
    }
    let best = max;
    for (const b of this.wallBoxes) {
      // a ray that starts inside a wall box (standing in a doorway's reveal) ignores it
      if (b.containsPoint(ray.origin)) continue;
      if (ray.intersectBox(b, hit)) {
        const d = hit.distanceTo(ray.origin);
        if (d < best) best = d;
      }
    }
    return best;
  }
}

const tmp = new Vector3();
const tmp2 = new Vector3();
const hit = new Vector3();

function pushOut(p: Vector3, minX: number, maxX: number, minZ: number, maxZ: number, r: number) {
  const qx = Math.min(maxX, Math.max(minX, p.x));
  const qz = Math.min(maxZ, Math.max(minZ, p.z));
  const dx = p.x - qx;
  const dz = p.z - qz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-10) {
    const d = Math.sqrt(d2);
    p.x = qx + (dx / d) * r;
    p.z = qz + (dz / d) * r;
    return true;
  }
  // the centre is inside the box: leave along the shortest way out
  const left = p.x - minX;
  const right = maxX - p.x;
  const back = p.z - minZ;
  const front = maxZ - p.z;
  const m = Math.min(left, right, back, front);
  if (m === left) p.x = minX - r;
  else if (m === right) p.x = maxX + r;
  else if (m === back) p.z = minZ - r;
  else p.z = maxZ + r;
  return true;
}
