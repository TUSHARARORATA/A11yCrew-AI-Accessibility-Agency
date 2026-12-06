import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runSecondEngine } from "../src/second-engine.mjs";
import { levelAViolations } from "../src/axe-reader.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const demoPage = join(here, "..", "demo-app", "index.html");

// The second engine is HTML_CodeSniffer. It is a different engine from axe-core, so a
// problem only one of them sees still counts. Only its "error" messages count as failures;
// its "notice" and "warning" messages are checks for a person, so they are not failures.

test("the second engine finds the five planted Level A problems on the demo page", async () => {
  const results = await runSecondEngine(demoPage);
  assert.deepEqual(
    [...new Set(levelAViolations(results))].sort(),
    ["button-name", "html-has-lang", "image-alt", "label", "link-name"],
  );
});

test("each reported element comes with a CSS path the fixer can use to find it", async () => {
  const results = await runSecondEngine(demoPage);
  for (const v of results.violations) {
    for (const node of v.nodes) {
      assert.equal(typeof node.target[0], "string");
      assert.ok(node.target[0].length > 0);
    }
  }
});

test("an error the second engine has no fix for keeps its own id, so it is reported as unfixed", async () => {
  const results = await runSecondEngine(demoPage);
  const unknown = results.violations.filter((v) => v.id.startsWith("htmlcs:"));
  // Every error on the demo page maps to a known rule, so nothing should be unknown here.
  assert.equal(unknown.length, 0);
});
