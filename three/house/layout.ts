/**
 * Floor plan of the house, in metres. The studio (the original room, see
 * objects/Room.ts) is the west annex: x and z in [-2.4, 2.4]. Its door in the
 * east wall opens into the living room. +x is east, +z is south.
 *
 *   z=-4.6 +-----------------+--------+-------------+
 *          |     KITCHEN     |  BATH  |   BEDROOM   |
 *   z=-1.2 |  (open plan)    +--door--+             |
 *          |                          +----door-----+ z=-0.6
 *  studio  |   DINING     LIVING      | HALL | STAIR|
 *   door ->|                          |      |  U   |
 *   z=4.2  +--------------------------+------+------+
 *        x=2.58                 x=9.0   10.9       13.0
 *
 * Upstairs is a lounge over the living room and the stair hall; the stair
 * continues to a small stair tower (a "mumty") that opens onto the roof.
 */

/** Floor levels: ground, first floor, roof. Floor-to-floor is 3.4 m (20 risers of 17 cm). */
export const LEVELS = [0, 3.4, 6.8] as const;
export const SLAB = 0.3;
export const CEILING = 3.1;
export const EXT_WALL = 0.2;
export const INT_WALL = 0.12;

/** Interior faces of the outer walls. */
export const HOUSE = { x0: 2.58, x1: 13.0, z0: -4.6, z1: 4.2 };
/** Outer faces. The west outer face is the studio's east wall line. */
export const OUTER = { x0: 2.4, x1: 13.2, z0: -4.8, z1: 4.4 };

/** Where the ground outside the house sits (a 30 cm plinth). */
export const GROUND_Y = -0.3;

export const ROOMS = {
  kitchen: { x0: 2.58, x1: 6.6, z0: -4.6, z1: -1.2 },
  bath: { x0: 6.72, x1: 9.0, z0: -4.6, z1: -1.32 },
  bed: { x0: 9.12, x1: 13.0, z0: -4.6, z1: -0.6 },
  living: { x0: 2.58, x1: 9.0, z0: -1.2, z1: 4.2 },
  hall: { x0: 9.0, x1: 10.9, z0: -0.48, z1: 4.2 },
};

/** Interior doors: centre along their wall and width. Height 2.1 m. */
export const DOOR_H = 2.1;
export const DOORS = {
  bath: { x: 7.83, w: 0.85, z: -1.26 },
  bed: { x: 9.78, w: 0.85, z: -0.54 },
};

/**
 * U-shaped stair against the east wall, stacked twice (ground -> first floor
 * -> roof). Flight A climbs north (-z) along x in [A0, A1]; flight B returns
 * south along x in [B0, B1]; the half landing is at the north end.
 */
export const STAIR = {
  /** Flight B, the 20 cm spine wall between the flights, flight A. */
  B0: 10.9,
  B1: 11.85,
  A0: 12.05,
  A1: 13.0,
  /** Half landing z range, flights z range, and the floor landing in front. */
  landing0: -0.48,
  flight0: 0.62,
  flight1: 3.14,
  front1: 4.2,
  risers: 10,
  rise: 0.17,
  /** Tread depth: 9 treads per flight. */
  going: 0.28,
};

/** The stair tower on the roof, with the rooftop door in its west wall. */
export const MUMTY = { x0: 10.7, x1: 13.2, z0: -0.68, z1: 4.4, top: 6.8 + 2.6 };
export const ROOF_DOOR = { z: 3.68, w: 0.85, x: 10.8 };

/** Parapet height above the roof deck. */
export const PARAPET = 1.05;

/** The front door, in the south wall of the hall, onto a porch and the garden. */
export const FRONT_DOOR = { x: 9.95, w: 0.95, h: 2.2 };

/** The garden inside the boundary wall, and the street to the south. */
export const PLOT = { x0: -8.8, x1: 18.8, z0: -10.8, z1: 11.8 };

/** The studio door, cut into the studio's east wall (see Room.ts). */
export const STUDIO_DOOR = { x: 2.49, z: 1.15, w: 0.9, h: 2.1 };
