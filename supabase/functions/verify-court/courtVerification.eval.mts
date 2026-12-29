/**
 * Offline replay of labeled structured model responses, not image/model inference.
 * Mirrors the Edge Function's branching order up to (but excluding) the database RPC.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import * as currentPolicy from "./courtVerification.ts";

type Decision = "accept" | "photo_reject" | "name_reject" | "service_error";
type Fixture = {
  id: string;
  slice: string;
  expected: Decision;
  patch?: Record<string, unknown>;
  omit?: string[];
  payload?: unknown;
  requestedSport?: "basketball" | "pickleball" | null;
};
type Policy = Pick<typeof currentPolicy, "normalizeGeminiResult" | "acceptsVerifiedCourt" | "matchesRequestedSport">;
const fixtureBytes = readFileSync(new URL("./courtVerification.eval.fixtures.json", import.meta.url));
const dataset = JSON.parse(fixtureBytes.toString()) as {version: number; base: Record<string, unknown>; cases: Fixture[]};
export const cases = dataset.cases;
const decisions: Decision[] = ["accept", "photo_reject", "name_reject", "service_error"];

export function evaluate(fixture: Fixture, policy: Policy = currentPolicy): Decision {
  let payload: unknown;
  if ("payload" in fixture) payload = fixture.payload;
  else {
    const fields = { ...dataset.base, ...fixture.patch };
    for (const field of fixture.omit ?? []) delete fields[field];
    payload = fields;
  }
  const analysis = policy.normalizeGeminiResult(payload);
  if (!analysis) return "service_error";
  const requested = fixture.requestedSport === undefined ? "basketball" : fixture.requestedSport;
  if (!policy.acceptsVerifiedCourt(analysis) || !policy.matchesRequestedSport(analysis, requested)) return "photo_reject";
  return analysis.nameOkay ? "accept" : "name_reject";
}

export function report(policy: Policy = currentPolicy) {
  const rows = cases.map(c => ({id: c.id, slice: c.slice, expected: c.expected, actual: evaluate(c, policy)}));
  const confusion = Object.fromEntries(decisions.map(expected => [
    expected, Object.fromEntries(decisions.map(actual => [actual, rows.filter(r => r.expected === expected && r.actual === actual).length])),
  ]));
  const valid = rows.filter(r => r.expected === "accept");
  const failures = rows.filter(r => r.expected !== "accept");
  return {
    total: rows.length,
    correct: rows.filter(r => r.expected === r.actual).length,
    validTotal: valid.length,
    validAccepted: valid.filter(r => r.actual === "accept").length,
    nonAcceptTotal: failures.length,
    falseAccepts: failures.filter(r => r.actual === "accept").length,
    malformedTotal: rows.filter(r => r.expected === "service_error").length,
    malformedPhotoRejects: rows.filter(r => r.expected === "service_error" && r.actual === "photo_reject").length,
    confusion,
    rows,
  };
}

// CLI: pass the exact baseline module extracted from Git to compare both versions.
// Without it, prints a standalone current-policy JSON report.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baselineFile = process.argv[2];
  const baseline = baselineFile ? report(await import(pathToFileURL(baselineFile).href)) : undefined;
  const candidate = report();
  console.log(JSON.stringify({
    datasetVersion: dataset.version,
    datasetSha256: createHash("sha256").update(fixtureBytes).digest("hex"),
    scope: "synthetic structured-response replay; no Gemini calls, photos, database writes, or device tests",
    ...(baseline ? { baseline } : {}),
    candidate,
  }, null, 2));
}
