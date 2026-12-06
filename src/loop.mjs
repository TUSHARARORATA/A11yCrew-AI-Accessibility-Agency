// The fix-and-recheck loop.
//
// Plain words: check the page, and if a Level A rule still fails, apply one round of fixes
// to a COPY of the page, then check again. Stop when every automated Level A check passes,
// or when we reach the round limit. Hitting the limit is reported honestly as "not passed".

import { levelAViolations } from "./axe-reader.mjs";

// audit and fix may be plain functions or async ones (the browser audit is async).
export async function runLoop({ page, audit, fix, maxRounds }) {
  // Work on a copy, so the original page is never changed by the fixer.
  let copy = structuredClone(page);
  let results = await audit(copy);
  let failing = levelAViolations(results);
  const history = [{ levelAViolations: failing }];
  let rounds = 0;

  while (failing.length > 0 && rounds < maxRounds) {
    copy = await fix(copy, results);
    rounds += 1;
    results = await audit(copy);
    failing = levelAViolations(results);
    history.push({ levelAViolations: failing });
  }

  return { passed: failing.length === 0, rounds, history, page: copy };
}
