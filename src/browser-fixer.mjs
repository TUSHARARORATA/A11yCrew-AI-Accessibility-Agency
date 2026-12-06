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
      const src = el.getAttribute("src") || "";
      // An inline picture (data: address) has no file name to describe it. An empty alt is the
      // standard way to say "this image is decoration", so a screen reader skips it.
      if (src.startsWith("data:")) {
        el.setAttribute("alt", "");
        return true;
      }
      const file = src.split("?")[0].split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
      if (!file) return false;
      el.setAttribute("alt", titleCase(file));
      return true;
    }

    // A field's own hint (placeholder) is the best name we have; otherwise its name or id.
    case "label": {
      const raw = el.getAttribute("placeholder") || el.getAttribute("name") || el.getAttribute("id");
      const name = (raw || "").replace(/[-_]+/g, " ").trim();
      if (!name) return false;
      el.setAttribute("aria-label", titleCase(name));
      return true;
    }

    // Page title: the first heading is the best description of the page we can find.
    case "document-title": {
      const heading = document.querySelector("h1, h2");
      const text = (heading && heading.textContent.trim().replace(/\s+/g, " ")) || "Untitled page";
      if (!document.head) document.documentElement.prepend(document.createElement("head"));
      let title = document.head.querySelector("title");
      if (!title) {
        title = document.createElement("title");
        document.head.appendChild(title);
      }
      if (title.textContent.trim()) return false;
      title.textContent = text;
      return true;
    }

    case "frame-title": {
      if (el.getAttribute("title")) return false;
      let host = "";
      try {
        host = new URL(el.getAttribute("src") || "", "https://x.invalid").hostname.replace(/^www\./, "");
      } catch (e) {
        host = "";
      }
      el.setAttribute("title", host && host !== "x.invalid" ? `Embedded content from ${host}` : "Embedded content");
      return true;
    }

    // A link whose "#id" target does not exist goes nowhere. A control that does something on
    // click but goes nowhere is a button, so we turn it into one and keep every attribute but href.
    case "dead-fragment-link": {
      if (el.tagName !== "A") return false;
      const id = (el.getAttribute("href") || "").replace(/^#/, "");
      if (!id || document.getElementById(id) || document.getElementsByName(id).length) return false;
      const button = document.createElement("button");
      for (const attr of el.attributes) {
        if (attr.name !== "href") button.setAttribute(attr.name, attr.value);
      }
      button.setAttribute("type", "button");
      button.append(...el.childNodes);
      el.replaceWith(button);
      return true;
    }

    // The old align="center" attribute becomes the same look written as CSS.
    case "deprecated-align": {
      const align = el.getAttribute("align");
      if (!align) return false;
      const css =
        el.tagName === "IMG" && align === "center"
          ? "display:block;margin-left:auto;margin-right:auto"
          : el.tagName === "IMG" && (align === "left" || align === "right")
            ? `float:${align}`
            : `text-align:${align}`;
      const old = (el.getAttribute("style") || "").trim().replace(/;?$/, ";");
      el.setAttribute("style", `${old === ";" ? "" : old + " "}${css}`);
      el.removeAttribute("align");
      return true;
    }

    // A form needs a button that sends it. We add a plain one at the end.
    case "form-submit-button": {
      if (el.tagName !== "FORM" || el.querySelector("[type=submit], button:not([type])")) return false;
      const button = document.createElement("button");
      button.setAttribute("type", "submit");
      button.textContent = "Submit";
      el.appendChild(button);
      return true;
    }

    // Two elements with one id: give the later one a new, unused id.
    case "duplicate-id": {
      const id = el.getAttribute("id");
      if (!id) return false;
      let n = 2;
      while (document.getElementById(`${id}-${n}`)) n += 1;
      el.setAttribute("id", `${id}-${n}`);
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
