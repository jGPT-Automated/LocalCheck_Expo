import { pathToFileURL } from "node:url";
import { cases, evaluate } from "./courtVerification.eval.mts";

const [mode, id] = process.argv.slice(2);
const fixture = cases.find(c => c.id === id);
if (!fixture || (mode !== "baseline" && mode !== "candidate")) throw new Error("Invalid evaluation mode or fixture id");
if (mode === "baseline") {
  const baseline = process.env.COURT_EVAL_BASELINE;
  if (!baseline) throw new Error("COURT_EVAL_BASELINE must point to the pinned baseline TypeScript module");
  console.log(evaluate(fixture, await import(pathToFileURL(baseline).href)));
} else {
  console.log(evaluate(fixture));
}
