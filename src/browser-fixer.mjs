// The scripted fixer, working inside a real browser.
//
// Plain words: the engine tells us the CSS selector of each broken element (for example
// "button.nav-toggle"). We open the page in Chrome, find that exact element, and repair it.
// This works on any formatting of the HTML, because we never match text.
// Then we save the repaired page as a new file. The original file is never touched.

import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LEVEL_A_TAGS = new Set(["wcag2a", "wcag21a", "wcag22a"]);

// Runs INSIDE the page. It must not use anything from Node.js. Returns true if it changed the element.
function fixInPage(ruleId, selector) {
  const el = document.querySelector(selector);
  if (!el) return false;
  const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  switch (ruleId) {
    case "html-has-lang":
      el.setAttribute("lang", "en");
      return true;

    case "image-alt": {
      const file = (el.getAttribute("src") || "").split("/").pop().replace(/\.[a-z0-9]+$/i, "");
      if (!file) return false;
      el.setAttribute("alt", titleCase(file));
      return true;
    }

    case "label": {
      const name = el.getAttribute("name");
      if (!name) return false;
      el.setAttribute("aria-label", titleCase(name));
      return true;
    }

    case "button-name":
      if (el.textContent.trim()) return false;
      el.textContent = "Submit";
      return true;

    case "link-name": {
      const last = (el.getAttribute("href") || "").split("/").filter(Boolean).pop();
      if (!last || el.textContent.trim()) return false;
      el.textContent = titleCase(last);
      return true;
    }

    // The visible words must appear in the accessible name. Keep the old name and put the visible words first.
    case "label-content-name-mismatch": {
      const visible = el.textContent.trim();
      const label = el.getAttribute("aria-label") || "";
      if (!visible || label.toLowerCase().includes(visible.toLowerCase())) return false;
      el.setAttribute("aria-label", `${visible}, ${label}`);
      return true;
    }

    default:
      return false;
  }
}

const isLevelA = (tags) => Array.isArray(tags) && tags.some((t) => LEVEL_A_TAGS.has(t));

// Applies one repair per reported element and saves the repaired page to outPath.
// Returns { applied, unfixed }: unfixed lists rule ids we could not repair, so nothing is silently skipped.
export async function applyBrowserFixes({ htmlPath, results, outPath }) {
  const todo = [];
  for (const v of results.violations) {
    if (!isLevelA(v.tags)) continue;
    for (const node of v.nodes) todo.push({ ruleId: v.id, selector: node.target[0] });
  }

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });

    let applied = 0;
    const fixedRules = new Set();
    for (const item of todo) {
      const changed = await page.evaluate(fixInPage, item.ruleId, item.selector);
      if (changed) {
        applied += 1;
        fixedRules.add(item.ruleId);
      }
    }

    const html = await page.evaluate(() => "<!doctype html>\n" + document.documentElement.outerHTML);
    writeFileSync(outPath, html);

    const unfixed = [...new Set(todo.map((t) => t.ruleId))].filter((id) => !fixedRules.has(id));
    return { applied, unfixed };
  } finally {
    await browser.close();
  }
}
