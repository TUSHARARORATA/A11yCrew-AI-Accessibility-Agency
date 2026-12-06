import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runBrowserAudit } from "../src/browser-audit.mjs";
import { levelAViolations, meetsLevelA, toRuleList } from "../src/axe-reader.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const demoPage = join(here, "..", "demo-app", "index.html");

test("the real browser audit finds exactly the five planted Level A problems", async () => {
  const results = await runBrowserAudit(demoPage);
  assert.deepEqual(
    [...levelAViolations(results)].sort(),
    ["button-name", "html-has-lang", "image-alt", "label", "link-name"],
  );
  assert.equal(meetsLevelA(results), false);
});

test("the browser audit output feeds the scoring rule list", async () => {
  const results = await runBrowserAudit(demoPage);
  const rules = toRuleList(results);
  const imageAlt = rules.find((r) => r.id === "image-alt");
  assert.ok(imageAlt, "image-alt should appear in the rule list");
  assert.equal(imageAlt.failedNodes, 1);
});
