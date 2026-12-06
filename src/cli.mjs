// Command-line entry point.
//
//   node src/cli.mjs                          audit and repair the demo page
//   node src/cli.mjs --repo <public-git-url>  audit and repair index.html in a public repo
//   add --export <name>                       also save the report and before/after pages in docs/data/
//                                             (this is what the live dashboard shows)
//
// The repaired copy and report.json are saved in runs/ (which git ignores). Nothing is pushed anywhere.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runDemoLoop } from "./run-demo.mjs";
import { runRepoLoop } from "./repo-audit.mjs";
import { buildReport } from "./report.mjs";

const args = process.argv.slice(2);
const option = (name) => (args.indexOf(name) >= 0 ? args[args.indexOf(name) + 1] : null);
const repoUrl = option("--repo");
const exportName = option("--export");

const startedAt = new Date();
const result = repoUrl ? await runRepoLoop({ repoUrl }) : await runDemoLoop();
const label = repoUrl ?? "demo-app/index.html";
const report = buildReport({
  target: label,
  kind: repoUrl ? "repo" : "demo",
  result,
  startedAt: startedAt.toISOString(),
  durationMs: Date.now() - startedAt.getTime(),
});

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "runs", startedAt.toISOString().replace(/[:.]/g, "-"));
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "fixed.html"), result.fixedHtml);
writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n");

if (exportName) {
  if (!/^[a-z0-9-]+$/.test(exportName)) throw new Error("--export needs a simple name: lowercase letters, digits and dashes");
  const data = join(root, "docs", "data");
  mkdirSync(data, { recursive: true });
  writeFileSync(join(data, `${exportName}.json`), JSON.stringify(report, null, 2) + "\n");
  // Only our own demo page is republished. Other people's sites are linked, never copied.
  if (!repoUrl) {
    writeFileSync(join(data, `${exportName}-before.html`), result.originalHtml);
    writeFileSync(join(data, `${exportName}-after.html`), result.fixedHtml);
  }
  // The dashboard reads every saved run from one script file, so it also works when opened from disk.
  const runs = Object.fromEntries(
    readdirSync(data)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(join(data, f), "utf8"))]),
  );
  writeFileSync(join(data, "runs.js"), `window.A11YCREW_RUNS = ${JSON.stringify(runs, null, 2)};\n`);
}

console.log(`Audited: ${label}`);
for (const step of report.timeline) {
  if (step.fixed) console.log(`  ${step.step.toLowerCase()} fixed: ${step.fixed.join(", ") || "nothing"}`);
  console.log(`  ${step.step.toLowerCase()}: ${step.failing.length} Level A rule(s) failing ${step.failing.length ? `(${step.failing.join(", ")})` : ""}`);
}
console.log(result.passed ? `PASSED: all automated Level A checks pass after ${result.rounds} round(s).` : `NOT PASSED after ${result.rounds} round(s). Remaining problems need a person to look.`);
console.log(`Repaired copy saved to: runs/${outDir.split("/runs/")[1]}/fixed.html`);
