// The loop for one HTML page. Used by the demo page and by any repo we audit.
//
// Plain words: write the page to a scratch file, check it in a real browser, apply the scripted
// fixes to the scratch copy, and repeat until every automated Level A check passes.

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runLoop } from "./loop.mjs";
import { runCombinedAudit } from "./combined-audit.mjs";
import { applyBrowserFixes } from "./browser-fixer.mjs";

export async function runHtmlLoop({ html, maxRounds = 3 }) {
  const scratch = mkdtempSync(join(tmpdir(), "a11ycrew-"));

  // Each check writes the current copy to its own file, so every round is kept for the record.
  let round = 0;
  const audit = async (copy) => {
    round += 1;
    const path = join(scratch, `round-${round}.html`);
    writeFileSync(path, copy.html);
    return runCombinedAudit(path);
  };
  // The fixer repairs the file the last audit just checked, and saves a new file for the re-check.
  // What each round repaired is kept, so the report can show it.
  const fixes = [];
  const fix = async (copy, results) => {
    const input = join(scratch, `round-${round}.html`);
    const output = join(scratch, `round-${round}-fixed.html`);
    fixes.push(await applyBrowserFixes({ htmlPath: input, results, outPath: output }));
    return { html: readFileSync(output, "utf8") };
  };

  const out = await runLoop({ page: { html }, audit, fix, maxRounds });
  return { passed: out.passed, rounds: out.rounds, history: out.history, fixes, originalHtml: html, fixedHtml: out.page.html };
}
