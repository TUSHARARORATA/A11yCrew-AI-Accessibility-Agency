// Runs the real accessibility engine (axe-core) on a page, inside a headless Chrome browser.
//
// Plain words: we open the page the way a browser would, inject axe-core into it, ask it to
// check every WCAG rule, and hand back the results. The results have the same shape the
// reader in src/axe-reader.mjs expects.

import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const AXE_SOURCE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Checks the WCAG 2.0 and 2.1 (and 2.2) rules, Level A and AA. Level A is what the stop rule uses.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function runBrowserAudit(htmlPath) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await page.evaluate(AXE_SOURCE);
    const results = await page.evaluate(async (tags) => {
      const r = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
      return { violations: r.violations, passes: r.passes, incomplete: r.incomplete, inapplicable: r.inapplicable };
    }, TAGS);
    return results;
  } finally {
    await browser.close();
  }
}
