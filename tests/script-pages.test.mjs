// Pages that use JavaScript must survive the repair.
//
// Bug found on a real repo: we saved the page AFTER its scripts had run, so the saved copy
// already held the script's own additions. When the copy loaded, the script added them again,
// and the repair itself created duplicate ids. The saved copy must hold the page's own markup only.

import { test } from "node:test";
import assert from "node:assert/strict";
import { runHtmlLoop } from "../src/html-loop.mjs";

const PAGE_WITH_SCRIPT = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Script page</title>
<script>
  // Like an icon-font kit: adds a style block with a fixed id every time the page loads.
  const style = document.createElement("style");
  style.id = "injected-by-script";
  style.textContent = ".x{color:#000}";
  document.head.appendChild(style);
</script>
</head>
<body>
  <img src="logo.png">
  <p>Hello</p>
</body>
</html>
`;

test("a page whose script adds elements still ends PASSED, with no duplicate ids", async () => {
  const out = await runHtmlLoop({ html: PAGE_WITH_SCRIPT, maxRounds: 3 });
  assert.equal(out.passed, true, `still failing: ${JSON.stringify(out.history.at(-1).levelAViolations)}`);
});

// A third-party widget (like a sign-in button) adds an iframe a moment after the page loads.
// It is not in the page's own markup, so the repaired copy gets a tiny script that names it.
const PAGE_WITH_LATE_IFRAME = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Late iframe</title></head>
<body>
  <h1>Sign in</h1>
  <div id="widget"></div>
  <script>
    setTimeout(() => {
      const frame = document.createElement("iframe");
      frame.srcdoc = "<p>widget</p>";
      document.getElementById("widget").appendChild(frame);
    }, 100);
  </script>
</body>
</html>
`;

test("an iframe that a script adds later gets a title, and the loop ends PASSED", async () => {
  const out = await runHtmlLoop({ html: PAGE_WITH_LATE_IFRAME, maxRounds: 3 });
  assert.equal(out.history[0].levelAViolations.length > 0, true, "the late iframe should be reported at first");
  assert.equal(out.passed, true, `still failing: ${JSON.stringify(out.history.at(-1).levelAViolations)}`);
  assert.match(out.fixedHtml, /a11ycrew-runtime-patch/);
});

test("the saved copy does not contain what the script adds, and keeps the script itself", async () => {
  const { fixedHtml } = await runHtmlLoop({ html: PAGE_WITH_SCRIPT, maxRounds: 3 });
  // The id appears once, inside the script's own source text, and never as a real <style> tag.
  assert.doesNotMatch(fixedHtml, /<style[^>]*id="injected-by-script"/);
  assert.match(fixedHtml, /createElement\("style"\)/);
  assert.match(fixedHtml, /alt="Logo"/);
});
