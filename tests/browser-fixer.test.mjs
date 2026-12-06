import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBrowserAudit } from "../src/browser-audit.mjs";
import { applyBrowserFixes } from "../src/browser-fixer.mjs";
import { levelAViolations } from "../src/axe-reader.mjs";

// Multi-line markup on purpose: the real personal site is formatted like this, and the
// engine's element HTML does not match the source text. Fixes must work on the element itself.
const FIXTURE = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Fixture</title></head>
<body>
  <img src="logo.png">
  <form>
    <input type="text" name="email">
    <button></button>
    <a href="/cart"></a>
  </form>
  <button
    class="nav-toggle"
    type="button"
    aria-label="Open navigation"
  >
    Menu
  </button>
</body>
</html>
`;

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "fixer-test-"));
  const input = join(dir, "in.html");
  const output = join(dir, "out.html");
  writeFileSync(input, FIXTURE);
  return { input, output };
}

test("applying fixes to the fixture removes every Level A problem it started with", async () => {
  const { input, output } = setup();
  const before = await runBrowserAudit(input);
  assert.ok(levelAViolations(before).length >= 6, "the fixture should start with several Level A problems");

  await applyBrowserFixes({ htmlPath: input, results: before, outPath: output });

  const after = await runBrowserAudit(output);
  assert.deepEqual(levelAViolations(after), []);
});

test("the repaired page keeps its visible text and says what each element is for", async () => {
  const { input, output } = setup();
  const before = await runBrowserAudit(input);
  await applyBrowserFixes({ htmlPath: input, results: before, outPath: output });
  const fixed = readFileSync(output, "utf8");

  assert.match(fixed, /<html lang="en">/);
  assert.match(fixed, /alt="Logo"/);
  assert.match(fixed, /aria-label="Email"/);
  assert.match(fixed, /<button[^>]*>Submit<\/button>/);
  assert.match(fixed, /<a href="\/cart"[^>]*>Cart<\/a>/);
  // The menu keeps its meaning and now contains the word the sighted user sees.
  assert.match(fixed, /aria-label="Menu, Open navigation"/);
});

test("each broken element is repaired once, even when both engines report it", async () => {
  const { runCombinedAudit } = await import("../src/combined-audit.mjs");
  const { input, output } = setup();
  const both = await runCombinedAudit(input);
  const out = await applyBrowserFixes({ htmlPath: input, results: both, outPath: output });
  // Six broken elements: page language, logo, email field, empty button, empty link, menu label.
  assert.equal(out.applied, 6);
});

test("a rule the fixer does not know is reported as unfixed, not silently skipped", async () => {
  const { input, output } = setup();
  const fake = {
    violations: [{ id: "some-future-rule", tags: ["wcag2a"], nodes: [{ target: ["img"], html: "<img>" }] }],
  };
  const out = await applyBrowserFixes({ htmlPath: input, results: fake, outPath: output });
  assert.deepEqual(out.unfixed, ["some-future-rule"]);
});
