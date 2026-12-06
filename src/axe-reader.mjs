// Reads the results from axe-core (the accessibility engine) in plain terms.
//
// Plain words: axe-core returns three lists of rules.
//   violations: the rule failed on some elements.
//   passes:     the rule passed on some elements.
//   incomplete: the engine could not decide. A person must check these, so we do not count them.
//
// The "Level A" checks are the rules tagged wcag2a, wcag21a or wcag22a. Level AA rules are
// not part of the loop's stop rule, which is "all automated Level A checks pass".

const LEVEL_A_TAGS = new Set(["wcag2a", "wcag21a", "wcag22a"]);

function isLevelA(tags) {
  return Array.isArray(tags) && tags.some((t) => LEVEL_A_TAGS.has(t));
}

function checkResults(results) {
  if (!results || !Array.isArray(results.violations) || !Array.isArray(results.passes)) {
    throw new Error("axe results must have violations and passes lists");
  }
}

// Turns axe results into the rule list that src/score.mjs expects.
export function toRuleList(results) {
  checkResults(results);
  const byId = new Map();

  for (const v of results.violations) {
    const entry = byId.get(v.id) || { id: v.id, failedNodes: 0, passedNodes: 0, levelA: false };
    entry.failedNodes += v.nodes.length;
    entry.levelA = entry.levelA || isLevelA(v.tags);
    byId.set(v.id, entry);
  }
  for (const p of results.passes) {
    const entry = byId.get(p.id) || { id: p.id, failedNodes: 0, passedNodes: 0, levelA: false };
    entry.passedNodes += p.nodes.length;
    byId.set(p.id, entry);
  }
  // "incomplete" is deliberately ignored: those are needs-review items, not passes.
  return [...byId.values()];
}

// The ids of rules that failed and belong to Level A.
export function levelAViolations(results) {
  checkResults(results);
  return results.violations.filter((v) => isLevelA(v.tags)).map((v) => v.id);
}

// The loop's stop rule: true when no Level A rule fails.
export function meetsLevelA(results) {
  return levelAViolations(results).length === 0;
}
