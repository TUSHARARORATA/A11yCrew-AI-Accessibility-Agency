// Fixes for the problems we met on real public repos (not just our own demo page).
// Each case below was seen in the wild: no <title>, an iframe with no title, an email field and
// a textarea with no label, a decorative inline image, a link that points to a missing id,
// the old "align" attribute, and two elements sharing one id.

import { test } from "node:test";
import assert from "node:assert/strict";
import { runHtmlLoop } from "../src/html-loop.mjs";

const REAL_WORLD = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"></head>
<body>
  <h1>My Portfolio</h1>
  <div align="center"><h4 align="center">Hello</h4></div>
  <a href="#auth" data-open-auth class="sign-in">Sign in</a>
  <iframe srcdoc="<p>map</p>"></iframe>
  <form>
    <input type="email" name="email_address" placeholder="Email Address">
    <textarea name="message"></textarea>
  </form>
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
  <p id="dup">one</p>
  <p id="dup">two</p>
</body>
</html>
`;

test("a page with real-world problems ends with every Level A check passing", async () => {
  const out = await runHtmlLoop({ html: REAL_WORLD, maxRounds: 3 });
  assert.equal(out.history[0].levelAViolations.length > 0, true, "the page should start broken");
  assert.equal(out.passed, true, `still failing: ${JSON.stringify(out.history.at(-1).levelAViolations)}`);
});

test("the repairs keep the page's meaning", async () => {
  const { fixedHtml } = await runHtmlLoop({ html: REAL_WORLD, maxRounds: 3 });
  assert.match(fixedHtml, /<title>My Portfolio<\/title>/, "title comes from the first heading");
  assert.match(fixedHtml, /<iframe[^>]*title="[^"]+"/);
  assert.match(fixedHtml, /<button[^>]*data-open-auth[^>]*>\s*Sign in\s*<\/button>/, "a link that goes nowhere becomes a button");
  assert.match(fixedHtml, /Sign in/);
  assert.doesNotMatch(fixedHtml, /align="center"/);
  assert.match(fixedHtml, /text-align:\s*center/);
  assert.equal((fixedHtml.match(/id="dup"/g) || []).length, 1, "ids are unique now");
});
