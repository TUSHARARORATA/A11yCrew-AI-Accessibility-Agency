import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// The demo page has deliberate accessibility problems. The answer key says what is planted,
// so we can prove the audit finds them and the fixer removes them.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "demo-app");
const html = readFileSync(join(root, "index.html"), "utf8");
const key = JSON.parse(readFileSync(join(root, "answer-key.json"), "utf8"));

test("the answer key lists five Level A problems and one Level AA problem", () => {
  const levelA = key.planted.filter((p) => p.level === "A");
  const levelAA = key.planted.filter((p) => p.level === "AA");
  assert.equal(levelA.length, 5);
  assert.equal(levelAA.length, 1);
});

test("every planted problem appears in the demo page exactly as the key says", () => {
  for (const p of key.planted) {
    assert.ok(html.includes(p.fragment), `missing in index.html: ${p.id} -> ${p.fragment}`);
  }
});

test("the demo page is a real page with a title, so the title itself is not a planted problem", () => {
  assert.ok(html.includes("<title>Demo Shop</title>"));
});
