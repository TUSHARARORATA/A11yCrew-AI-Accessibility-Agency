// The second accessibility engine: HTML_CodeSniffer (HTMLCS).
//
// Plain words: axe-core is the first engine. HTMLCS is a different engine written by a
// different team, so it can catch a problem that axe misses. We run it in the same Chrome
// browser, keep only its "error" messages (definite failures), and translate them into the
// same shape the axe results use, so the loop treats both engines the same way.

import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const HTMLCS_SOURCE = readFileSync(require.resolve("html_codesniffer/build/HTMLCS.js"), "utf8");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// HTMLCS message codes are long paths such as "WCAG2A.Principle1....H37". Each pattern here
// maps one code to the same rule id that axe uses, so one fix serves both engines.
const CODE_TO_RULE = [
  [/\.H57\.2$/, "html-has-lang"],
  [/\.H37$/, "image-alt"],
  // Every kind of form field that has no name (text, email, password, select, textarea...).
  [/\.F68$|\.H91\.(Input\w*|Textarea|Select)\.Name$/, "label"],
  [/\.H91\.Button\.Name$/, "button-name"],
  [/\.H91\.A\.NoContent$/, "link-name"],
  [/\.H25\.1\.NoTitleEl$|\.H25\.1\.EmptyTitle$/, "document-title"],
  [/\.H64\.1$/, "frame-title"],
  // These four have no axe twin, so they get their own names (and their own fixes).
  [/\.H49\.AlignAttr$/, "deprecated-align"],
  [/\.G1,G123,G124\.NoSuchID$/, "dead-fragment-link"],
  [/\.H32\.2$/, "form-submit-button"],
  [/\.F77$/, "duplicate-id"],
];

// Turns an HTMLCS code into a rule id. Codes we do not map keep a prefix, so they show up as unfixed.
export function ruleIdFor(code) {
  const hit = CODE_TO_RULE.find(([pattern]) => pattern.test(code));
  return hit ? hit[1] : `htmlcs:${code}`;
}

export async function runSecondEngine(htmlPath) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
    await page.evaluate(HTMLCS_SOURCE);
    // Everything inside this function runs in the page, so the CSS-path helper lives inside it.
    const messages = await page.evaluate(
      () =>
        new Promise((resolve) => {
          // Builds a CSS path for an element, so the fixer can find it again.
          const cssPath = (el) => {
            if (el === document.documentElement) return "html";
            const parts = [];
            let node = el;
            while (node && node !== document.documentElement && node.nodeType === 1) {
              let index = 1;
              let sib = node;
              while ((sib = sib.previousElementSibling)) {
                if (sib.tagName === node.tagName) index += 1;
              }
              parts.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${index})`);
              node = node.parentElement;
            }
            return ["html", ...parts].join(" > ");
          };
          HTMLCS.process("WCAG2A", document, () => {
            const out = HTMLCS.getMessages().map((m) => {
              const el = m.element && m.element.nodeType === 1 ? m.element : null;
              return {
                type: m.type,
                code: m.code,
                html: el ? el.outerHTML.split(">")[0] + ">" : "",
                target: el ? cssPath(el) : "",
              };
            });
            resolve(out);
          });
        }),
    );

    // Type 1 is an "error": a definite failure. Types 2 and 3 are warnings and notices for a person.
    const errors = messages.filter((m) => m.type === 1 && m.target);
    const byRule = new Map();
    for (const m of errors) {
      const id = ruleIdFor(m.code);
      if (!byRule.has(id)) byRule.set(id, { id, tags: ["wcag2a"], nodes: [] });
      byRule.get(id).nodes.push({ target: [m.target], html: m.html });
    }
    return { violations: [...byRule.values()], passes: [], incomplete: [], inapplicable: [] };
  } finally {
    await browser.close();
  }
}
