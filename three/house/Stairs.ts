import { BufferGeometry, CylinderGeometry, Float32BufferAttribute } from "three";
import type { Builder } from "./Builder";
import { CEILING, LEVELS, STAIR } from "./layout";

/**
 * The dog-leg stair, built once per storey. Ground floor flights are solid
 * masonry (a storage cupboard sits under flight B); the upper flights float
 * on a stepped soffit so the stairwell stays open and bright.
 *
 * Walking uses ramps (see Nav.ts): flight A rises from the floor landing at
 * z = flight1 to the half landing at z = flight0, flight B comes back.
 */

const { A0, A1, B0, B1, landing0, flight0, flight1, risers, rise, going } = STAIR;
/** Height climbed by one flight (1.7 m). */
const FLIGHT_RISE = risers * rise;

function rail(b: Builder, x: number, z0: number, y0: number, z1: number, y1: number) {
  const dz = z1 - z0;
  const dy = y1 - y0;
  const len = Math.hypot(dz, dy);
  const g = new CylinderGeometry(0.024, 0.024, len + 0.12, 12);
  b.mesh(g, b.m.walnut, x, (y0 + y1) / 2, (z0 + z1) / 2, { rotX: Math.atan2(dz, dy), cast: false });
  // brackets every metre or so
  const n = Math.max(2, Math.round(len / 1.1));
  for (let i = 0; i <= n; i++) {
    const t = 0.08 + (i / n) * 0.84;
    b.cyl(0.008, 0.008, 0.07, b.m.brushed, x, y0 + dy * t - 0.04, z0 + dz * t, { cast: false, seg: 8 });
  }
}

/** Sloped glass panel between two points along x = `x`, `h` tall, with a rail on top. */
export function glassBalustrade(b: Builder, x: number, z0: number, y0: number, z1: number, y1: number, h = 0.95) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([x, y0 + 0.04, z0, x, y1 + 0.04, z1, x, y1 + h, z1, x, y0 + h, z0], 3));
  g.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  b.mesh(g, b.m.glass, 0, 0, 0, { cast: false, receive: false, keepUV: true });
  // steel posts and a timber cap rail
  const len = Math.hypot(z1 - z0, y1 - y0);
  const posts = Math.max(2, Math.round(len / 1.2));
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const z = z0 + (z1 - z0) * t;
    const y = y0 + (y1 - y0) * t;
    b.box(0.03, h, 0.03, b.m.blackMetal, x, y + h / 2, z, { cast: false });
  }
  const cap = new CylinderGeometry(0.028, 0.028, len + 0.04, 10);
  b.mesh(cap, b.m.walnut, x, (y0 + y1) / 2 + h, (z0 + z1) / 2, { rotX: Math.atan2(z1 - z0, y1 - y0), cast: false });
}

export function buildStairs(b: Builder, storey: 0 | 1) {
  const base = LEVELS[storey];
  const top = LEVELS[storey + 1];
  const solid = storey === 0;
  const m = b.m;
  const tread = 0.035;

  // ---- flight A: climbs north (-z) along the east wall
  for (let i = 1; i < risers; i++) {
    const yTop = base + rise * i;
    const zFront = flight1 - going * (i - 1);
    const zBack = flight1 - going * i;
    const y0 = solid ? base : yTop - rise - 0.32;
    b.span(A0, y0, zBack, A1, yTop - tread, zFront, m.paintWhite);
    // tread with a small nosing over the riser below
    b.span(A0 + 0.005, yTop - tread, zBack, A1 - 0.005, yTop, zFront + 0.02, m.oakTread);
  }
  // ---- half landing
  const landY = base + FLIGHT_RISE;
  b.span(B0, solid ? base : landY - 0.26, landing0, A1, landY - tread, flight0, m.paintWhite);
  b.span(B0, landY - tread, landing0, A1, landY, flight0 + 0.02, m.oakTread);
  if (solid) b.collide(B0, landing0, A1, flight0, base, landY - 0.42);
  // ---- flight B: back south (+z)
  for (let i = 1; i < risers; i++) {
    const yTop = landY + rise * i;
    const zBack = flight0 + going * (i - 1);
    const zFront = flight0 + going * i;
    const y0 = solid ? base : yTop - rise - 0.32;
    b.span(B0, y0, zBack, B1, yTop - tread, zFront, m.paintWhite);
    b.span(B0 + 0.005, yTop - tread, zBack - 0.02, B1 - 0.005, yTop, zFront, m.oakTread);
    // ground floor: the solid mass under flight B blocks the hallway, but not the flight itself
    if (solid) b.collide(B0, zBack, B1, zFront, base, yTop - 0.42);
  }
  if (solid) {
    // the face of flight B towards the hall front holds a cupboard door (see House.ts)
    b.collide(B0, flight1 - going, B1, flight1, base, CEILING);
  }

  // ---- spine wall between the flights, with a handrail on each side
  b.span(B1, base, flight0, A0, top, flight1, m.paintWhite);
  b.nav.box(B1, flight0, A0, flight1, base, top, true);
  rail(b, A0 + 0.06, flight1, base + 0.9, flight0, landY + 0.9);
  rail(b, B1 - 0.06, flight0, landY + 0.9, flight1, top + 0.9);
  // and along the outer walls
  rail(b, A1 - 0.06, flight1, base + 0.9, flight0, landY + 0.9);

  // ---- walking surfaces
  b.nav.ramp(A0, flight0, A1, flight1, "z", flight1, flight0, base, landY);
  b.nav.floor(B0, landing0, A1, flight0, landY);
  b.nav.ramp(B0, flight0, B1, flight1, "z", flight0, flight1, landY, top);
}
