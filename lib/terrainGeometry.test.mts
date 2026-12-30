import assert from "node:assert/strict";
import { test } from "node:test";

import { buildScene, COURT_HALF, RING_CELLS } from "./geofenceTerrainModel.ts";
import {
  easeOutBack,
  fitPose,
  hexToRgb,
  PITCH_TERRAIN,
  project,
  riseAt,
  rubber,
  shade,
  visibleFaces,
  YAW_LIMIT,
  YAW_TERRAIN,
} from "./terrainGeometry.ts";

test("flat view looks straight down: height does not move a point", () => {
  const pose = { yaw: 0, pitch: 0, scale: 10, cx: 100, cy: 50 };
  assert.deepEqual(project(pose, 1, 0, 2), project(pose, 1, 5, 2));
  assert.deepEqual(project(pose, 1, 0, 2), [110, 70]);
});

test("tilted view: taller is higher on screen", () => {
  const pose = { yaw: 0, pitch: PITCH_TERRAIN, scale: 10, cx: 0, cy: 0 };
  assert.ok(project(pose, 0, 2, 0)[1] < project(pose, 0, 0, 0)[1]);
});

test("a box shows its top last, and only the top when flat", () => {
  const tilted = { yaw: YAW_TERRAIN, pitch: PITCH_TERRAIN, scale: 10, cx: 0, cy: 0 };
  const faces = visibleFaces(tilted, 0, 0, 1, 1, 2);
  assert.equal(faces.length, 3);
  assert.equal(faces.at(-1)?.tone, 0);
  const flat = visibleFaces({ ...tilted, pitch: 0 }, 0, 0, 1, 1, 2);
  assert.equal(flat.length, 1);
});

test("fitPose keeps the whole board inside the box with its padding", () => {
  const pose = fitPose(YAW_TERRAIN, PITCH_TERRAIN, 8.5, 5.5, 2.6, 340, 176, 14);
  for (const x of [-8.5, 8.5]) {
    for (const z of [-5.5, 5.5]) {
      for (const y of [0, 2.6]) {
        const [px, py] = project(pose, x, y, z);
        assert.ok(px >= 13.9 && px <= 326.1, `x ${px}`);
        assert.ok(py >= 13.9 && py <= 162.1, `y ${py}`);
      }
    }
  }
});

test("easing lands exactly, rise waves out from the middle", () => {
  assert.equal(easeOutBack(0), 0);
  assert.equal(easeOutBack(1), 1);
  assert.equal(riseAt(1, 1), 1);
  assert.ok(riseAt(0.4, 0) > riseAt(0.4, 1));
});

test("rubber passes values in range and resists past the edge", () => {
  assert.equal(rubber(0.2, -YAW_LIMIT, YAW_LIMIT), 0.2);
  const past = rubber(YAW_LIMIT + 1, -YAW_LIMIT, YAW_LIMIT);
  assert.ok(past > YAW_LIMIT && past < YAW_LIMIT + 0.18);
});

test("colours: hex parses, shade darkens", () => {
  assert.deepEqual(hexToRgb("#FC4C02"), [252, 76, 2]);
  assert.deepEqual(hexToRgb("#fff"), [255, 255, 255]);
  assert.equal(shade([100, 100, 100], 0.5), "rgb(50,50,50)");
});

test("scene: same every time, court clear, nothing tall inside the circle", () => {
  assert.deepEqual(buildScene(), buildScene());
  const cells = buildScene();
  for (const c of cells) {
    assert.ok(!(Math.abs(c.x) <= COURT_HALF.x && Math.abs(c.z) <= COURT_HALF.z), "court footprint is clear");
    if (Math.hypot(c.x, c.z) <= RING_CELLS) assert.equal(c.kind, "inside");
    if (c.kind === "block") assert.ok(c.level >= 1 && c.level <= 4);
  }
  assert.ok(cells.some((c) => c.kind === "block"));
});
