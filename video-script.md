# A11yCrew: 3-minute demo video script

**Goal:** show the loop going from failing to PASSED, on our demo page and on a real public repo, in plain words.

**The one claim to repeat:** "A11yCrew loops until all automated WCAG Level A checks pass, checked by two engines."

| Time | On screen | What you say |
|---|---|---|
| 0:00–0:20 | Title card: A11yCrew: AI Accessibility Agency | "Many websites fail basic accessibility checks. A11yCrew audits a public repo, fixes a copy, re-tests with a second engine, and loops until the automated Level A checks pass." |
| 0:20–0:45 | Open `demo-app/index.html` in the browser | "This page has six deliberate problems. Five are Level A. A person using a screen reader would hit these." |
| 0:45–1:15 | Terminal: `npm run audit` | "Two engines, axe-core and HTML_CodeSniffer, run in a real Chrome browser and list the problems before any fix." |
| 1:15–1:45 | Terminal output: round 1 fixes, then "PASSED" | "The repair step fixes only the reported elements, on a copy. Then both engines check again. Zero Level A failures: passed." |
| 1:45–2:15 | Terminal: `npm run audit -- --repo https://github.com/eruditewbt/eruditewbt.github.io.git` | "Now a real public repo we have never touched. Three Level A problems, fixed on a copy in one round, and both engines pass it." |
| 2:15–2:35 | Side-by-side of original and `runs/…/fixed.html` | "Here is the exact change: labels on fields, a better button label, and a dead link turned into a real button." |
| 2:35–2:50 | Test output: `npm test` | "Every rule was written with a test first, and all 45 tests pass." |
| 2:50–3:00 | Closing card | "A11yCrew: an AI accessibility agency that loops until Level A passes. Thank you." |
