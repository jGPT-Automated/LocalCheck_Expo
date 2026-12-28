import { cases } from "./courtVerification.eval.mts";

// Generate tests from the same labeled dataset as the dependency-free CI gate.
const provider = "exec:node --no-warnings --experimental-strip-types ./supabase/functions/verify-court/courtVerification.promptfoo-provider.mts";
console.log(JSON.stringify({
  description: "LocalCheck structured Gemini response contract (offline; not model inference)",
  prompts: ["{{id}}"],
  providers: [
    {id: provider + " baseline", label: "Pinned baseline"},
    {id: provider + " candidate", label: "Candidate"},
  ],
  tests: cases.map(f => ({
    description: f.id,
    vars: {id: f.id, slice: f.slice},
    assert: [{type: "equals", value: f.expected, metric: "decision_correct"}],
  })),
}, null, 2));
