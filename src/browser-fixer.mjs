// The scripted fixer, working inside a real browser.
//
// Plain words: the engine tells us the CSS selector of each broken element (for example
// "button.nav-toggle"). We open the page in Chrome, find that exact element, and repair it.
// This works on any formatting of the HTML, because we never match text.
// Then we save the repaired page as a new file. The original file is never touched.

import puppeteer from "puppeteer-core";
import { findChrome } from "./chrome.mjs";
import { openSettled } from "./settle.mjs";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const LEVEL_A_TAGS = new Set(["wcag2a", "wcag21a", "wcag22a"]);

// Runs INSIDE the page. It must not use anything from Node.js. Returns true if it changed the element.
function fixInPage(ruleId, selector) {
  const el = document.querySelector(selector);
  if (!el) return false;
  const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  switch (ruleId) {
    // Each fix skips an element that is already fixed: both engines can report the same element.
    case "html-has-lang":
      if ((el.getAttribute("lang") || "").trim()) return false;
      el.setAttribute("lang", "en");
      return true;

    case "image-alt": {
      if (el.hasAttribute("alt")) return false;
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
      if ((el.getAttribute("aria-label") || "").trim()) return false;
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

// Runs inside the repaired copy when it loads. Gives every iframe without a title a plain one.
const RUNTIME_FRAME_PATCH = `(function () {
  function name() {
    document.querySelectorAll("iframe:not([title])").forEach(function (f) {
      f.setAttribute("title", "Embedded content");
    });
  }
  name();
  new MutationObserver(name).observe(document.documentElement, { childList: true, subtree: true });
})();`;

const isLevelA = (tags) => Array.isArray(tags) && tags.some((t) => LEVEL_A_TAGS.has(t));

// Applies one repair per reported element and saves the repaired page to outPath.
// Returns { applied, unfixed }: unfixed lists rule ids we could not repair, so nothing is silently skipped.
export async function applyBrowserFixes({ htmlPath, results, outPath }) {
  const todo = [];
  for (const v of results.violations) {
    if (!isLevelA(v.tags)) continue;
    for (const node of v.nodes) todo.push({ ruleId: v.id, selector: node.target[0] });
  }

  const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  try {
    const url = pathToFileURL(htmlPath).href;

    // Step 1: open the page with its scripts ON, the way a visitor sees it, and note what kind of
    // element each report points at. Scripts may add elements, so the reports can include those.
    const live = await browser.newPage();
    await openSettled(live, url);
    const liveTags = [];
    for (const item of todo) {
      liveTags.push(await live.evaluate((sel) => document.querySelector(sel)?.tagName ?? null, item.selector));
    }

    // Step 2: repair a copy of the page's OWN markup (scripts OFF). If we saved the page after its
    // scripts ran, the copy would hold what the scripts added, and the scripts would add it again
    // when the copy loads (this created duplicate ids on a real repo).
    const copy = await browser.newPage();
    await copy.setJavaScriptEnabled(false);
    await copy.goto(url, { waitUntil: "load" });

    let applied = 0;
    let lateFrame = false; // true if any reported iframe is one that only a script creates
    const fixedRules = new Set();
    for (const [i, item] of todo.entries()) {
      // Safety check: only touch the element if it is the same kind of element in the original
      // markup. Elements that only a script creates cannot be repaired here, and are reported as unfixed.
      const sameKind = await copy.evaluate((sel, tag) => document.querySelector(sel)?.tagName === tag, item.selector, liveTags[i]);
      if (!sameKind) {
        if (item.ruleId === "frame-title") lateFrame = true;
        continue;
      }
      const changed = await copy.evaluate(fixInPage, item.ruleId, item.selector);
      if (changed) {
        applied += 1;
        fixedRules.add(item.ruleId);
      }
    }

    // An iframe that only a script creates (a sign-in button, a map) is not in the markup, so we
    // cannot edit it. Instead the copy gets a tiny script that gives every untitled iframe a title
    // the moment it appears.
    if (lateFrame) {
      await copy.evaluate((source) => {
        if (document.getElementById("a11ycrew-runtime-patch")) return;
        const script = document.createElement("script");
        script.id = "a11ycrew-runtime-patch";
        script.textContent = source;
        document.body.appendChild(script);
      }, RUNTIME_FRAME_PATCH);
      fixedRules.add("frame-title");
      applied += 1;
    }

    const html = await copy.evaluate(() => "<!doctype html>\n" + document.documentElement.outerHTML);
    writeFileSync(outPath, html);

    const unfixed = [...new Set(todo.map((t) => t.ruleId))].filter((id) => !fixedRules.has(id));
    return { applied, fixedRules: [...fixedRules], unfixed };
  } finally {
    await browser.close();
  }
}
