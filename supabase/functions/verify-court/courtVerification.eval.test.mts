import assert from "node:assert/strict";
import { test } from "node:test";
import { cases, evaluate, report } from "./courtVerification.eval.mts";

test("court response evaluation fixture identifiers are unique", () => {
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  assert.ok(cases.length >= 50);
});

for (const fixture of cases) {
  test(`court response eval: ${fixture.id}`, () => {
    assert.equal(evaluate(fixture), fixture.expected, fixture.slice);
  });
}

test("release gate: no false accepts, no valid cases lost, no malformed results consume a photo attempt", () => {
  const result = report();
  assert.equal(result.falseAccepts, 0);
  assert.equal(result.validAccepted, result.validTotal);
  assert.equal(result.malformedPhotoRejects, 0);
});
