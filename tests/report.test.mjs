import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport } from "../src/report.mjs";

const RESULT = {
  passed: true,
  rounds: 1,
  history: [{ levelAViolations: ["label", "image-alt", "label"] }, { levelAViolations: [] }],
  fixes: [{ applied: 3, fixedRules: ["image-alt", "label"], unfixed: [] }],
};

test("a report lists each round: what failed, and what was fixed", () => {
  const r = buildReport({ target: "demo-app/index.html", kind: "demo", result: RESULT, startedAt: "2026-12-06T12:00:00.000Z", durationMs: 4200 });
  assert.equal(r.passed, true);
  assert.equal(r.rounds, 1);
  assert.deepEqual(r.timeline, [
    { step: "Before fixes", failing: ["image-alt", "label"] },
    { step: "Round 1", fixed: ["image-alt", "label"], fixesApplied: 3, failing: [] },
  ]);
  assert.deepEqual(r.summary, { failingBefore: 2, failingAfter: 0 });
  assert.equal(r.target, "demo-app/index.html");
  assert.equal(r.durationMs, 4200);
});

test("a run that does not pass says so, and keeps what is left", () => {
  const notPassed = {
    passed: false,
    rounds: 1,
    history: [{ levelAViolations: ["frame-title"] }, { levelAViolations: ["frame-title"] }],
    fixes: [{ applied: 0, fixedRules: [], unfixed: ["frame-title"] }],
  };
  const r = buildReport({ target: "x", kind: "repo", result: notPassed, startedAt: "t", durationMs: 1 });
  assert.equal(r.passed, false);
  assert.deepEqual(r.timeline[1].failing, ["frame-title"]);
  assert.deepEqual(r.summary, { failingBefore: 1, failingAfter: 1 });
});

test("rule ids from the second engine are shown in a readable form", () => {
  const res = {
    passed: false,
    rounds: 0,
    history: [{ levelAViolations: ["htmlcs:WCAG2A.Principle1.Guideline1_3.1_3_1.H49.AlignAttr"] }],
    fixes: [],
  };
  const r = buildReport({ target: "x", kind: "repo", result: res, startedAt: "t", durationMs: 1 });
  assert.deepEqual(r.timeline[0].failing, ["htmlcs:H49.AlignAttr"]);
});
