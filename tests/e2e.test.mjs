import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runDemoLoop } from "../src/run-demo.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const demoFile = join(here, "..", "demo-app", "index.html");

test("the full loop fixes all five planted Level A problems on the demo page", async () => {
  const before = readFileSync(demoFile, "utf8");
  const out = await runDemoLoop({ maxRounds: 3 });

  assert.equal(out.passed, true, "every automated Level A check should pass");
  assert.ok(out.rounds <= 3);
  // Both engines report the same five problems, so count distinct rules, not repeated reports.
  assert.equal(new Set(out.history[0].levelAViolations).size, 5, "the page starts with five Level A problems");
  assert.equal(out.history.at(-1).levelAViolations.length, 0, "and ends with none");
  assert.ok(out.fixedHtml.includes('<html lang="en">'));
});

test("the Level AA problem is left as it was, because it is not in the stop rule", async () => {
  const out = await runDemoLoop({ maxRounds: 3 });
  assert.ok(out.fixedHtml.includes('<p style="color:#999;background:#fff">'));
});

test("the original demo file on disk is never changed", async () => {
  const before = readFileSync(demoFile, "utf8");
  await runDemoLoop({ maxRounds: 3 });
  assert.equal(readFileSync(demoFile, "utf8"), before);
});
