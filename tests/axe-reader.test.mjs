import { test } from "node:test";
import assert from "node:assert/strict";
import { toRuleList, levelAViolations, meetsLevelA } from "../src/axe-reader.mjs";

// Shapes copied from what axe-core returns: each entry has an id, tags and a list of nodes.
const node = { target: ["#x"] };
const violation = (id, tags, count) => ({ id, tags, nodes: Array.from({ length: count }, () => node) });
const passed = (id, count) => ({ id, tags: [], nodes: Array.from({ length: count }, () => node) });
const results = (over = {}) => ({ violations: [], passes: [], incomplete: [], inapplicable: [], ...over });

test("a rule counts its failing and passing elements", () => {
  const rules = toRuleList(
    results({ violations: [violation("image-alt", ["wcag2a"], 2)], passes: [passed("image-alt", 3)] }),
  );
  const imageAlt = rules.find((r) => r.id === "image-alt");
  assert.equal(imageAlt.failedNodes, 2);
  assert.equal(imageAlt.passedNodes, 3);
});

test("a rule that only passed has no failing elements", () => {
  const rules = toRuleList(results({ passes: [passed("label", 2)] }));
  assert.deepEqual(rules.find((r) => r.id === "label"), { id: "label", failedNodes: 0, passedNodes: 2, levelA: false });
});

test("needs-review (incomplete) items are not counted as pass or fail", () => {
  const rules = toRuleList(results({ incomplete: [passed("color-contrast", 4)] }));
  assert.equal(rules.find((r) => r.id === "color-contrast"), undefined);
});

test("the Level A stop rule is blocked by any failing Level A rule", () => {
  const r = results({ violations: [violation("image-alt", ["wcag2a", "wcag111"], 1)] });
  assert.equal(meetsLevelA(r), false);
  assert.deepEqual(levelAViolations(r), ["image-alt"]);
});

test("a Level AA-only failure does not block the Level A stop rule", () => {
  const r = results({ violations: [violation("color-contrast", ["wcag2aa"], 1)] });
  assert.equal(meetsLevelA(r), true);
  assert.deepEqual(levelAViolations(r), []);
});

test("a page with no violations at all meets Level A", () => {
  assert.equal(meetsLevelA(results({ passes: [passed("image-alt", 5)] })), true);
});

test("bad input is an error, not a guess", () => {
  assert.throws(() => toRuleList(null), /results/);
  assert.throws(() => meetsLevelA({ passes: [] }), /results/);
});
