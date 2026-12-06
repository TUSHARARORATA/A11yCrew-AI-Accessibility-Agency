import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runCombinedAudit } from "../src/combined-audit.mjs";
import { applyBrowserFixes } from "../src/browser-fixer.mjs";
import { levelAViolations, meetsLevelA } from "../src/axe-reader.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const demoPage = join(here, "..", "demo-app", "index.html");

test("the combined audit reports the planted Level A problems from both engines", async () => {
  const results = await runCombinedAudit(demoPage);
  assert.deepEqual(
    [...new Set(levelAViolations(results))].sort(),
    ["button-name", "html-has-lang", "image-alt", "label", "link-name"],
  );
  assert.equal(meetsLevelA(results), false);
});

test("fixing from the combined results clears Level A on both engines", async () => {
  const dir = mkdtempSync(join(tmpdir(), "combined-"));
  const input = join(dir, "in.html");
  const output = join(dir, "out.html");
  copyFileSync(demoPage, input);

  const before = await runCombinedAudit(input);
  await applyBrowserFixes({ htmlPath: input, results: before, outPath: output });
  const after = await runCombinedAudit(output);

  assert.equal(meetsLevelA(after), true, `still failing: ${levelAViolations(after).join(", ")}`);
});
