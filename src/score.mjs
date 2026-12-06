// Scoring for the A11yCrew audit.
//
// Plain words: an audit lists accessibility rules. Each rule says how many
// page elements FAILED it and how many PASSED it. This file turns that list
// into one number from 0 to 100 (the "automated accessibility score").
//
// It only measures the checks the engine can run. It never means
// "fully compliant". The loop stops when every automated Level A check passes.

// How much each rule counts. A bigger number gives the rule a bigger share of the score.
// Rules not listed here get a middle weight, so a new axe-core rule never breaks scoring.
const WEIGHTS = {
  "image-alt": 8,
  label: 8,
  "button-name": 8,
  "link-name": 6,
  "color-contrast": 6,
  "focus-order-semantics": 2,
};
const UNKNOWN_WEIGHT = 4;

export function ruleWeight(ruleId) {
  return Object.prototype.hasOwnProperty.call(WEIGHTS, ruleId) ? WEIGHTS[ruleId] : UNKNOWN_WEIGHT;
}

function checkRule(rule) {
  const id = rule && rule.id;
  for (const field of ["failedNodes", "passedNodes"]) {
    const value = rule[field];
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`rule "${id}" has a bad ${field}: it must be a whole number, zero or more`);
    }
  }
}

// Returns { score, applicableRules, failedRules }.
// score is null when no rule had any elements to test, so we never show a fake 100.
export function scoreAudit(audit) {
  if (!audit || !Array.isArray(audit.rules)) {
    throw new Error("scoreAudit needs an audit object with a rules list");
  }
  audit.rules.forEach(checkRule);

  // A rule that found no elements on the page does not apply, so it is ignored.
  const applicable = audit.rules.filter((r) => r.failedNodes + r.passedNodes > 0);
  if (applicable.length === 0) {
    return { score: null, applicableRules: 0, failedRules: 0 };
  }

  // Partial credit: each rule earns its weight times the share of its elements that passed.
  let earned = 0;
  let possible = 0;
  for (const r of applicable) {
    const weight = ruleWeight(r.id);
    const total = r.failedNodes + r.passedNodes;
    earned += weight * (r.passedNodes / total);
    possible += weight;
  }

  return {
    score: Math.round((earned / possible) * 100),
    applicableRules: applicable.length,
    failedRules: applicable.filter((r) => r.failedNodes > 0).length,
  };
}
