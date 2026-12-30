/**
 * Isometric "terrain" geometry for drawn 3D scenes, ported from Kokonut UI's
 * Activity Terrain (MIT, @dorianbaffier, kokonutui.com/docs/cards/activity-terrain).
 * Same camera (yaw turns the board, pitch tilts it up from flat), same
 * visible-face rules and face tones, same wave-rise easing. The original
 * draws on a web canvas; this returns plain polygons so react-native-svg can
 * draw them. Pure and tested (`terrainGeometry.test.mts`).
 */

export const DEG = Math.PI / 180;
/** Kokonut's resting terrain view: tilted 56°, turned 18°. */
export const PITCH_TERRAIN = 56 * DEG;
export const YAW_TERRAIN = 18 * DEG;
/** How far a drag can turn it before it pulls back. */
export const YAW_LIMIT = 38 * DEG;
/** Drag, in radians per px (Kokonut's value). */
export const DRAG_YAW = 0.32 * DEG;
/** Share of the rise the far end lags by, so columns come up in a wave. */
export const WAVE = 0.7;
/** Face tones: how much each face is darkened (top, front wall, side wall). */
export const TONE = { top: 0, front: 0.22, side: 0.38 } as const;

export type Point = [number, number];
export type Rgb = [number, number, number];

export interface Pose {
  yaw: number;
  pitch: number;
  scale: number;
  cx: number;
  cy: number;
}

export interface Face {
  points: Point[];
  tone: number;
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** A gentle overshoot, so each column pops as it lands. */
export function easeOutBack(t: number) {
  const c = 1.4;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Resistance past an edge: the further out, the less it moves. */
export function rubber(value: number, min: number, max: number) {
  if (value < min) return min - 0.18 * (1 - Math.exp((value - min) / 0.18));
  if (value > max) return max + 0.18 * (1 - Math.exp((max - value) / 0.18));
  return value;
}

/** World (x right, y up, z toward the viewer) to screen. */
export function project(pose: Pose, x: number, y: number, z: number): Point {
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const xr = x * cos - z * sin;
  const zr = x * sin + z * cos;
  return [pose.cx + xr * pose.scale, pose.cy + (zr * Math.cos(pose.pitch) - y * Math.sin(pose.pitch)) * pose.scale];
}

/** The faces of a box standing on the ground that face the camera, top last. */
export function visibleFaces(pose: Pose, x0: number, z0: number, x1: number, z1: number, h: number): Face[] {
  const p = (x: number, y: number, z: number) => project(pose, x, y, z);
  const faces: Face[] = [];
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  if (h > 0.02 && pose.pitch > 0.01) {
    // Of the four walls, the ones whose outward side points at the camera.
    faces.push(
      cos > 0
        ? { points: [p(x0, 0, z1), p(x1, 0, z1), p(x1, h, z1), p(x0, h, z1)], tone: TONE.front }
        : { points: [p(x0, 0, z0), p(x1, 0, z0), p(x1, h, z0), p(x0, h, z0)], tone: TONE.front },
    );
    if (sin > 0.001) {
      faces.push({ points: [p(x1, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x1, h, z0)], tone: TONE.side });
    } else if (sin < -0.001) {
      faces.push({ points: [p(x0, 0, z0), p(x0, 0, z1), p(x0, h, z1), p(x0, h, z0)], tone: TONE.side });
    }
  }
  faces.push({ points: [p(x0, h, z0), p(x1, h, z0), p(x1, h, z1), p(x0, h, z1)], tone: TONE.top });
  return faces;
}

/** Back-to-front depth of a point on the ground: draw smaller values first. */
export const depth = (yaw: number, x: number, z: number) => x * Math.sin(yaw) + z * Math.cos(yaw);

/**
 * Scale and centre so a board of halfW × halfD (world units from the middle)
 * and up to maxH tall fits the box with padding, at the current turn and tilt.
 */
export function fitPose(
  yaw: number,
  pitch: number,
  halfW: number,
  halfD: number,
  maxH: number,
  width: number,
  height: number,
  padding: number,
): Pose {
  const probe: Pose = { yaw, pitch, scale: 1, cx: 0, cy: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [-halfW, halfW]) {
    for (const z of [-halfD, halfD]) {
      for (const y of [0, maxH]) {
        const [px, py] = project(probe, x, y, z);
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
    }
  }
  const scale = Math.min((width - padding * 2) / (maxX - minX), (height - padding * 2) / (maxY - minY));
  return {
    yaw,
    pitch,
    scale,
    cx: width / 2 - ((minX + maxX) / 2) * scale,
    cy: height / 2 - ((minY + maxY) / 2) * scale,
  };
}

/** How far a column has risen: a wave travelling out from the origin. */
export function riseAt(lift: number, distance01: number) {
  return easeOutBack(clamp(lift * (1 + WAVE) - distance01 * WAVE, 0, 1));
}

export function hexToRgb(value: string): Rgb {
  const hex = value.trim().replace("#", "");
  const n = Number.parseInt(hex.length === 3 ? hex.replace(/./g, "$&$&") : hex, 16);
  return [Math.floor(n / 65_536) % 256, Math.floor(n / 256) % 256, n % 256];
}

/** Darken a colour by `amount` (0 keeps it, 1 is black). */
export function shade([r, g, b]: Rgb, amount: number) {
  const k = 1 - amount;
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

/** Blend `b` into `a` by t. */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export const toPath = (points: Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
