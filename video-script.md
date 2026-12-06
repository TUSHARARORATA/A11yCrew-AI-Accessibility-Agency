# A11yCrew: 3-minute demo video script (draft, not recorded)

**Goal:** show the loop working on a real page, in plain words, with no overclaiming.

| Time | On screen | What you say |
|---|---|---|
| 0:00–0:20 | Title card: A11yCrew: AI Accessibility Agency | "Many websites fail basic accessibility checks. A11yCrew checks a page, repairs a copy, and checks again until the automated Level A checks pass." |
| 0:20–0:50 | Open `demo-app/index.html` in the browser | "This page has six deliberate problems. Five are Level A, one is Level AA. A person using a screen reader would hit these." |
| 0:50–1:20 | Terminal: `npm run audit` | "The engine, axe-core, runs in a real Chrome browser and lists the problems before any fix." |
| 1:20–2:00 | Terminal output: round 1 fixes, then "PASSED" | "The repair step fixes only the reported elements, on a copy. Then the engine checks again." |
| 2:00–2:30 | Side-by-side of the original and `runs/…/fixed.html` | "Here is the exact change: a language on the page, alt text on the image, labels on the field and link, and a word on the button." |
| 2:30–2:50 | Test output: `npm test` | "Every rule was written with a test first, and all tests pass." |
| 2:50–3:00 | README "What it does not do" section | "It does not prove full accessibility. Some checks need a person. We say so." |

**Do not say:** "fully compliant", "100% accessible", "AI-run" unless the build really uses AI for the fixes. Right now the fixes are scripted.
