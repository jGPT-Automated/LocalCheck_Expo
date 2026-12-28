// Reduce Promptfoo's export to auditable fixture-level scores and compare
// every decision to the dependency-free replay. No private runtime paths.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const [rawPath, replayPath] = process.argv.slice(2);
if (!rawPath || !replayPath) throw new Error("Pass raw Promptfoo JSON and baseline/candidate replay JSON");
const rawBytes = readFileSync(rawPath);
const raw = JSON.parse(rawBytes.toString());
const replay = JSON.parse(readFileSync(replayPath, "utf8"));
assert.equal(raw.metadata.promptfooVersion, "0.128.0");
assert.equal(raw.results.stats.errors, 0);
const rows = raw.results.results.map((r: any) => {
  const mode = r.provider.label === "Pinned baseline" ? "baseline" : r.provider.label === "Candidate" ? "candidate" : null;
  assert.ok(mode, "unexpected provider");
  const expected = replay[mode].rows.find((c: any) => c.id === r.vars.id);
  assert.ok(expected, "unknown fixture");
  assert.equal(r.response.output, expected.actual);
  assert.equal(r.success, expected.actual === expected.expected);
  assert.equal(r.testCase.assert[0].value, expected.expected);
  return {
    mode, id: r.vars.id, slice: r.vars.slice,
    expected: expected.expected, output: r.response.output,
    pass: r.success, score: r.score,
    assertionReason: r.gradingResult.componentResults[0].reason,
    localProcessLatencyMs: r.latencyMs,
  };
});
assert.equal(rows.length, replay.baseline.total + replay.candidate.total);
assert.equal(new Set(rows.map((r: any) => r.mode + ":" + r.id)).size, rows.length);
rows.sort((a: any, b: any) => a.mode.localeCompare(b.mode) || a.id.localeCompare(b.id));
const byMode = Object.fromEntries(["baseline", "candidate"].map(mode => {
  const slice = rows.filter((r: any) => r.mode === mode);
  return [mode, {total: slice.length, passed: slice.filter((r: any) => r.pass).length, failed: slice.filter((r: any) => !r.pass).length}];
}));
console.log(JSON.stringify({
  framework: "Promptfoo", version: "0.128.0", datasetSha256: replay.datasetSha256,
  rawExportSha256: createHash("sha256").update(rawBytes).digest("hex"),
  timestamp: raw.results.timestamp, providerErrors: raw.results.stats.errors,
  scope: "local executable providers, exact-match decision assertions; latency is process overhead, not model latency",
  byMode, rows,
}, null, 2));
