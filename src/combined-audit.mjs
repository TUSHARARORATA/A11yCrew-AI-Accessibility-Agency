// Runs both accessibility engines and merges their findings into one list.
//
// Plain words: axe-core and HTML_CodeSniffer are two separate checkers. A page only passes the
// loop when neither of them reports a Level A failure. Merging them keeps the loop's stop rule
// the same as before: no Level A failure left.

import { runBrowserAudit } from "./browser-audit.mjs";
import { runSecondEngine } from "./second-engine.mjs";

export async function runCombinedAudit(htmlPath) {
  const [axe, second] = await Promise.all([runBrowserAudit(htmlPath), runSecondEngine(htmlPath)]);
  return {
    violations: [...axe.violations, ...second.violations],
    passes: axe.passes,
    incomplete: axe.incomplete,
    inapplicable: axe.inapplicable,
  };
}
