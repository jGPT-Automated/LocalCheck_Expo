/**
 * The block scene behind the auto check-in visual: a small neighbourhood of
 * blocks on a grid, the court in the middle, and the check-in circle around
 * it. Inside the circle the ground stays low and picks up the accent so the
 * circle reads as the place; outside, blocks of varying height stand in for
 * the streets around. Illustrative, never a claim about real buildings: the
 * same seed draws the same scene for every court. Pure, tested.
 */
/** A deterministic random stream (Kokonut's demo-data generator), so the scene looks the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16_807) % 2_147_483_647;
    return s / 2_147_483_647;
  };
}
export const COLS = 17; // x from -8 to 8
export const ROWS = 11; // z from -5 to 5
/** The circle, in cells. The court is drawn about this big against it. */
export const RING_CELLS = 4.4;
/** The court slab, in cells (half sizes). */
export const COURT_HALF = { x: 0.95, z: 0.55 } as const;
export const COURT_HEIGHT = 0.12;
export const MAX_BLOCK = 2.6;
/** Gap between neighbouring blocks, in cells. */
export const GAP = 0.18;

export type CellKind = "street" | "inside" | "block";

export interface SceneCell {
  /** Cell centre in world units, the court at 0,0. */
  x: number;
  z: number;
  kind: CellKind;
  height: number;
  /** 0 (lowest) to 4 (tallest), the shade a block takes. */
  level: number;
  /** Distance from the court, 0 at the middle to 1 at the far corner. */
  distance: number;
}

const halfX = (COLS - 1) / 2;
const halfZ = (ROWS - 1) / 2;
const span = Math.hypot(halfX, halfZ);

export function buildScene(seed = 7): SceneCell[] {
  const random = seeded(seed);
  const cells: SceneCell[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const x = col - halfX;
      const z = row - halfZ;
      // Draw two values per cell whatever its kind, so one cell's kind never
      // reshuffles the rest of the scene.
      const a = random();
      const b = random();
      const r = Math.hypot(x, z);
      // The court's own footprint stays clear for the slab.
      if (Math.abs(x) <= COURT_HALF.x + 0.2 && Math.abs(z) <= COURT_HALF.z + 0.2) continue;
      const distance = r / span;
      if (r <= RING_CELLS) {
        cells.push({ x, z, kind: "inside", height: 0.05 + a * 0.12, level: 0, distance });
        continue;
      }
      const street = col % 4 === 0 || row % 3 === 0;
      if (street || b < 0.14) {
        cells.push({ x, z, kind: "street", height: 0.03, level: 0, distance });
        continue;
      }
      // Taller further out, with the odd tower, so the circle sits in a dip.
      const reach = Math.min(1, (r - RING_CELLS) / (span - RING_CELLS));
      const norm = Math.min(1, 0.18 + 0.45 * reach + 0.5 * a ** 2.2);
      cells.push({
        x,
        z,
        kind: "block",
        height: 0.2 + norm * (MAX_BLOCK - 0.2),
        level: Math.max(1, Math.ceil(norm * 4)),
        distance,
      });
    }
  }
  return cells;
}

/** Points around the check-in circle on the ground, in world units. */
export function ringPoints(steps = 72): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    out.push([Math.cos(t) * RING_CELLS, Math.sin(t) * RING_CELLS]);
  }
  return out;
}

export const BOARD = { halfW: halfX + 0.5, halfD: halfZ + 0.5 } as const;
