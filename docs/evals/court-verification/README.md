# Court verification — structured-response evaluation

**Decision: review candidate on a branch; do not deploy from these results.**

## Product objective & release criteria

The Add Court experience should be fast enough to encourage on-site contributions without sacrificing map integrity. Gemini classifies the submitted photograph; a separate deterministic gate checks confidence, supported sport/setting, selection match and name review before an atomic database write. The model can be uncertain or return malformed output. An invalid provider response must not become an accepted court or consume a user's limited photo attempts. A genuine negative photo verdict should continue to consume an attempt under the existing policy. No changes to the confidence threshold, camera/location behavior, quota, duplicate detection, database, or name review logic beyond the positive-response contract.

The replay release gate is zero false accepts, all labeled valid responses accepted, all malformed service responses correctly classified as service errors, and no regression on normal negative photo/name decisions. These are **synthetic model-output contract** criteria, not a claim about actual model accuracy or live user outcomes.

## Experiment design

- Baseline: `f46dad4b4f4f00bb37644f03094c8bc44753f183`, original `courtVerification.ts` extracted directly from Git.
- Candidate: stricter normalization on this branch; positive contradictory/missing rejection and name codes, non-boolean verification and invalid confidence are not trusted. The existing exception/failure path cancels the reservation instead of treating the output as a failed photo.
- Frozen dataset v1: `supabase/functions/verify-court/courtVerification.eval.fixtures.json`; 64 synthetic labeled responses, each with fixture ID, scenario slice, expected decision and optional requested sport. The suite was authored before implementation and includes boundary and challenge combinations; these are correlated, intentionally constructed examples, not an independent holdout or real-world prevalence sample.
- Scoring: exact match among accept, photo rejection, name rejection, service error. The runner invokes the actual normalization/acceptance/sport-match functions and follows Edge Function ordering up to the database write; the existing source contract tests check the RPC wiring. It does not execute the handler, provider or database.
- All outputs use fabricated payloads only. No real photo, credential, court location, label, or user ID is present.

## Executed result (Node 24.24.0, December 27, 2026 US Central)

| Metric | Baseline | Candidate |
|---|---:|---:|
| Correct decisions | 37/64 | 64/64 |
| Valid responses accepted | 12/12 | 12/12 |
| Non-accept responses incorrectly accepted | 19/52 | 0/52 |
| Malformed responses correctly routed to service error | 6/33 | 33/33 |
| Malformed responses incorrectly routed to photo rejection | 8/33 | 0/33 |
| Ordinary photo rejection decisions correct | 14/14 | 14/14 |
| Ordinary name rejection decisions correct | 5/5 | 5/5 |

[Per-case outputs and confusion matrices](2026-12-27-results.json) are committed and include the dataset SHA-256. The original eight court unit tests passed against the baseline; 74 focused court tests (eight existing, 64 cases, two aggregate/fixture checks) pass against the candidate. The complete backend command's equivalent Node invocations passed 94 behavior tests and 18 source tests. No live provider checks, device checks or production deployment were performed.

Failure analysis: the original normalizer coerced verified=true to a clean rejection code even if the raw response specified an explicit rejection. It rounded or clamped scores outside the provider's integer contract. Missing or non-boolean verification could be treated as a negative instead of an invalid response. The candidate returns null in those cases so the existing handler treats them as a service error. The baseline preserves some legacy rejection/name-code fallbacks for negative verdicts; the candidate intentionally preserves those as well.

## Reproduce (no keys or dependencies needed beyond Node >=22)

From the repository root:
```sh
tmp=$(mktemp -d)
baseline="$tmp/baseline.ts"
git show f46dad4b4f4f00bb37644f03094c8bc44753f183:supabase/functions/verify-court/courtVerification.ts > "$baseline"
node --no-warnings --experimental-strip-types supabase/functions/verify-court/courtVerification.eval.mts "$baseline"
rm "$baseline"
pnpm test:backend
# Current policy-only JSON
pnpm eval:court-verification
```

### Conventional eval framework: Promptfoo 0.128.0

Executed a two-provider comparison using Promptfoo local executable providers
and exact-match assertions on the same frozen dataset. **101/128 assertions
passed, 27 baseline assertions failed, zero provider errors; candidate
64/64, baseline 37/64.** All 128 Promptfoo decisions were independently
cross-checked against the native replay. The [fixture-level Promptfoo
export](2026-12-27-promptfoo-results.json) retains expected output, actual
output, assertion score/reason, and local process duration for every row;
its SHA-256 references the full raw framework export. Process duration is
not Gemini latency, and no tokens were used. The nonzero Promptfoo exit code
(100) is expected for the historical baseline's failed assertions; the
normal backend CI test checks only the current candidate.

Reproduce the traditional framework run from the repository root (requires
network to install the pinned CLI if not cached; no API key):

```sh
tmp=$(mktemp -d)
baseline="$tmp/baseline.ts"
config="$PWD/.court-promptfoo-local-$$.json"
git show f46dad4b4f4f00bb37644f03094c8bc44753f183:supabase/functions/verify-court/courtVerification.ts > "$baseline"
node --no-warnings --experimental-strip-types supabase/functions/verify-court/courtVerification.promptfoo-config.mts > "$config"
COURT_EVAL_BASELINE="$baseline" PROMPTFOO_DISABLE_TELEMETRY=1 npx --yes promptfoo@0.128.0 eval -c "$config" --no-cache --no-write -o "$tmp/promptfoo-raw.json"
# Expected exit 100 for baseline assertion failures; then verify every row:
node --no-warnings --experimental-strip-types supabase/functions/verify-court/courtVerification.eval.mts "$baseline" > "$tmp/replay.json"
node --no-warnings --experimental-strip-types supabase/functions/verify-court/courtVerification.promptfoo-summary.mts "$tmp/promptfoo-raw.json" "$tmp/replay.json"
rm "$config"
# Keep "$tmp" for inspection (the raw JSON contains only synthetic fixture IDs).
```

The regression test is part of the normal backend test target and fails CI for a mismatch. The comparison deliberately keeps the baseline as an extracted immutable revision rather than a stale copied implementation.

## Next: image-level model evaluation before production change

Keep the application boundary result separate from visual model accuracy. Collect consented, privacy-reviewed fresh photos and hold out entire courts/scenes (not neighboring frames of the same scene). Include playable basketball/pickleball at different settings, camera photos of displays/printed photos of courts, maps/listing screenshots, non-courts, wrong sports, unplayable courts and difficult lighting. Record an independent human label and disagreement/adjudication. Use the exact deployed prompt/model and a candidate with controlled changes; repeat on identical frozen cases. Log model ID, prompt version, image-set hash, category, actual/expected, failure reason, latency and token cost where available, excluding image contents and identifying location. Report spoiler-accept rate separately for screen/print/listing classes, genuine-court recall, uncertain responses, precision and tradeoffs; use independent holdout and confidence intervals when sample size warrants. First establish the current model baseline; choose a release threshold with product owner based on acceptable map contamination and re-submission friction, and inspect failures before recommending rollout. A score from synthetic model outputs cannot substitute for this measurement.
