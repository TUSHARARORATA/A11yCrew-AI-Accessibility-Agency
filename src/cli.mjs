// Command-line entry point.
//
//   node src/cli.mjs                          audit and repair the demo page
//   node src/cli.mjs --repo <public-git-url>  audit and repair index.html in a public repo
//
// The repaired copy is saved in runs/ (which git ignores). Nothing is pushed anywhere.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runDemoLoop } from "./run-demo.mjs";
import { runRepoLoop } from "./repo-audit.mjs";

const args = process.argv.slice(2);
const repoIndex = args.indexOf("--repo");
const repoUrl = repoIndex >= 0 ? args[repoIndex + 1] : null;

const result = repoUrl ? await runRepoLoop({ repoUrl }) : await runDemoLoop();

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "..", "runs", new Date().toISOString().replace(/[:.]/g, "-"));
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "fixed.html"), result.fixedHtml);

const label = repoUrl ?? "demo-app/index.html";
console.log(`Audited: ${label}`);
result.history.forEach((h, i) => {
  const name = i === 0 ? "before fixes" : `after round ${i}`;
  // Both engines can report the same rule, so list each failing rule once.
  const rules = [...new Set(h.levelAViolations)].sort();
  console.log(`  ${name}: ${rules.length} Level A rule(s) failing ${rules.length ? `(${rules.join(", ")})` : ""}`);
});
console.log(result.passed ? `PASSED: all automated Level A checks pass after ${result.rounds} round(s).` : `NOT PASSED after ${result.rounds} round(s). Remaining problems need a person to look.`);
console.log(`Repaired copy saved to: ${outDir}/fixed.html`);
