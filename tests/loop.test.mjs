import { test } from "node:test";
import assert from "node:assert/strict";
import { runLoop } from "../src/loop.mjs";

// A fake "page" with a list of Level A problems. The scripted fixer removes one per round.
const LEVEL_A = { id: "image-alt", tags: ["wcag2a"] };
const node = { target: ["img"] };
const resultsFor = (page) => ({
  violations: page.problems.map((p) => ({ id: p.id, tags: p.tags, nodes: [node] })),
  passes: [{ id: "label", tags: [], nodes: [node, node] }],
  incomplete: [],
  inapplicable: [],
});
const audit = (page) => resultsFor(page);
const fixOne = (copy) => {
  copy.problems = copy.problems.slice(1);
  return copy;
};

test("does nothing when the page already passes Level A", async () => {
  const out = await runLoop({ page: { problems: [] }, audit, fix: fixOne, maxRounds: 5 });
  assert.equal(out.passed, true);
  assert.equal(out.rounds, 0);
});

test("keeps fixing until every Level A check passes, and records each round", async () => {
  const out = await runLoop({
    page: { problems: [LEVEL_A, LEVEL_A] },
    audit,
    fix: fixOne,
    maxRounds: 5,
  });
  assert.equal(out.passed, true);
  assert.equal(out.rounds, 2);
  assert.equal(out.history.length, 3); // before fixing, after round 1, after round 2
  assert.equal(out.history[0].levelAViolations.length, 2);
  assert.equal(out.history.at(-1).levelAViolations.length, 0);
});

test("stops at the round limit and says it did not pass (no fake pass)", async () => {
  const stubbornFix = (copy) => copy; // never fixes anything
  const out = await runLoop({ page: { problems: [LEVEL_A] }, audit, fix: stubbornFix, maxRounds: 3 });
  assert.equal(out.passed, false);
  assert.equal(out.rounds, 3);
});

test("works on a copy, so the original page object is never changed", async () => {
  const page = { problems: [LEVEL_A] };
  await runLoop({ page, audit, fix: fixOne, maxRounds: 5 });
  assert.equal(page.problems.length, 1);
});
