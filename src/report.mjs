// Turns one loop run into a small JSON report, for the live dashboard and the saved runs.
//
// Plain words: the loop gives us raw lists (every failing rule, round by round). The report
// keeps each rule once, says what was fixed in each round, and gives a short summary.

// "htmlcs:WCAG2A.Principle1.Guideline1_3.1_3_1.H49.AlignAttr" becomes "htmlcs:H49.AlignAttr".
const readable = (id) => id.replace(/^htmlcs:WCAG2A\.Principle\d\.Guideline[\d_]+\.[\d_]+\./, "htmlcs:");
const distinct = (ids) => [...new Set(ids.map(readable))].sort();

export function buildReport({ target, kind, result, startedAt, durationMs }) {
  const timeline = result.history.map((h, i) => {
    const failing = distinct(h.levelAViolations);
    if (i === 0) return { step: "Before fixes", failing };
    const fix = result.fixes[i - 1] || { applied: 0, fixedRules: [] };
    return { step: `Round ${i}`, fixed: distinct(fix.fixedRules), fixesApplied: fix.applied, failing };
  });
  return {
    target,
    kind,
    startedAt,
    durationMs,
    engines: ["axe-core", "HTML_CodeSniffer"],
    passed: result.passed,
    rounds: result.rounds,
    summary: { failingBefore: timeline[0].failing.length, failingAfter: timeline.at(-1).failing.length },
    timeline,
  };
}
