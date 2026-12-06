# A11yCrew demo video script

Length: 2:25. Voice: Kokoro `af_heart` (offline, open weights). Every frame is a real page: the live dashboard, the demo page, and a real CLI run.

Rebuild: `python scripts/video/tts.py`, then `node scripts/video/record.mjs`, then `node scripts/video/build.mjs`.

| Time | On screen | Voice |
|---|---|---|
| 0:00 | Title card | Introducing A11yCrew. An AI accessibility agency. |
| 0:05 | Live dashboard, top | It audits a public repo, fixes a copy, re-tests with a second engine, and loops until automated WCAG Level A checks pass. |
| 0:15 | WebAIM Million 2026 numbers | In 2026, WebAIM tested the top one million home pages. 95.9% had WCAG failures, with 56 errors per page. |
| 0:26 |  | Missing alt text. Missing form labels. Empty links and empty buttons. A screen reader user hits these every single day. |
| 0:34 |  | And five of the six most common failures are Level A problems that a machine can find, and repair. |
| 0:41 | Dashboard: How it works | A11yCrew works like a small agency. Two engines audit the page, a fixer repairs a copy, and both engines check again, until nothing at Level A fails. |
| 0:52 | Demo shop page with five planted problems | Here is our demo shop page, with five planted Level A problems. |
| 0:57 | Live CLI run on the demo page | We run the loop. Two engines written by different teams, axe-core and HTML Code Sniffer, agree on five failing rules. |
| 1:06 |  | One round of repairs, on a copy. Both engines check again. Zero Level A failures. Passed. |
| 1:13 | Dashboard: before and after | Here is exactly what changed. A page language, alt text, a label, a button name, and link text. It looks the same, but now a screen reader can use it. |
| 1:24 | Real public repo run (recorded output) | But does it work beyond a demo? We ran it on real public repositories that we did not write. |
| 1:30 | Dashboard: real repo run cards | A personal site with a dead link and unlabeled fields: passed in one round. A JavaScript heavy site with a sign in widget: passed in one round. |
| 1:40 |  | The original repositories are never touched. We repair a copy, and link to the source. |
| 1:46 | Dashboard: results and timeline | Every run is saved as a report, and the live dashboard shows each round. What failed, what was fixed, and what is left. |
| 1:55 | Test suite output (recorded) | Every rule was written test first. 49 tests pass, including the bugs that real sites taught us. |
| 2:02 | Deck slide: How it is built | Under the hood, Node, Puppeteer, and a real Chrome browser. Repairs go onto the page's own markup, so scripts never duplicate content. |
| 2:12 | Dashboard: Honest limits | And we say what it does not prove. Passing means the automated Level A checks pass. A person still reviews the words it adds. |
| 2:21 | Title card | A11yCrew. Audit, fix, re-test, until Level A passes. |
