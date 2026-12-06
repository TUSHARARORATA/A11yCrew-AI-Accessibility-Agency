import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreAudit, ruleWeight } from "../src/score.mjs";

const rule = (id, failedNodes, passedNodes) => ({ id, impact: "serious", failedNodes, passedNodes });

test("a page where every applicable rule passes scores 100", () => {
  const r = scoreAudit({ rules: [rule("image-alt", 0, 5), rule("label", 0, 2)] });
  assert.equal(r.score, 100);
  assert.equal(r.failedRules, 0);
});

test("a page where every applicable rule fails everywhere scores 0", () => {
  const r = scoreAudit({ rules: [rule("image-alt", 4, 0), rule("label", 2, 0)] });
  assert.equal(r.score, 0);
  assert.equal(r.failedRules, 2);
});

test("fixing some of the failing elements raises the score a little (partial credit)", () => {
  const before = scoreAudit({ rules: [rule("image-alt", 4, 0)] }).score;
  const half = scoreAudit({ rules: [rule("image-alt", 2, 2)] }).score;
  const done = scoreAudit({ rules: [rule("image-alt", 0, 4)] }).score;
  assert.ok(before < half && half < done, `${before} < ${half} < ${done}`);
  assert.equal(half, 50);
});

test("a more serious rule counts for more than a minor one", () => {
  assert.ok(ruleWeight("image-alt") > ruleWeight("focus-order-semantics"));
  const badCritical = scoreAudit({ rules: [rule("image-alt", 1, 0), rule("focus-order-semantics", 0, 1)] }).score;
  const badMinor = scoreAudit({ rules: [rule("image-alt", 0, 1), rule("focus-order-semantics", 1, 0)] }).score;
  assert.ok(badCritical < badMinor);
});

test("rules that do not apply to the page (no elements at all) are ignored", () => {
  const r = scoreAudit({ rules: [rule("image-alt", 0, 3), rule("video-caption", 0, 0)] });
  assert.equal(r.applicableRules, 1);
  assert.equal(r.score, 100);
});

test("a page with nothing to test has no score, instead of a fake 100", () => {
  assert.equal(scoreAudit({ rules: [] }).score, null);
  assert.equal(scoreAudit({ rules: [rule("image-alt", 0, 0)] }).score, null);
});

test("unknown rules get a middle weight so a new axe-core rule never crashes the score", () => {
  assert.equal(ruleWeight("some-future-rule"), 4);
});

test("bad input is an error, not a guess", () => {
  assert.throws(() => scoreAudit(null), /audit/);
  assert.throws(() => scoreAudit({ rules: [{ id: "x", failedNodes: -1, passedNodes: 0 }] }), /x/);
  assert.throws(() => scoreAudit({ rules: [{ id: "x", failedNodes: "2", passedNodes: 0 }] }), /x/);
});
