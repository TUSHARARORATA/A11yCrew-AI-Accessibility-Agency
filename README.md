# A11yCrew: AI Accessibility Agency

A11yCrew checks a web page for accessibility problems, repairs a copy of it, checks again, and repeats until every automated WCAG Level A check passes.

## What it does, in plain words

1. **Check.** It opens the page in a real Chrome browser and runs two accessibility engines on it: `axe-core` and `HTML_CodeSniffer`. They are written by different teams, so each can catch what the other misses.
2. **Repair.** For each Level A problem either engine reports, it applies one known, safe fix to the element the engine points at, inside the browser, on a scratch copy of the page.
3. **Check again.** It re-runs the engine on the repaired copy.
4. **Repeat.** It stops when no Level A rule fails, or at a round limit. At the limit it says "not passed" instead of pretending.

The original page is never changed. The repaired copy is saved in `runs/`, which git ignores.

## What it does not do

- It does not prove a page is fully accessible. Some problems need a person (the engine lists these as "needs review" and we do not count them).
- It only checks automated rules. Level AA problems are reported but do not stop the loop.
- It does not push changes anywhere.

## Run it

```bash
npm install
npm test                                  # all checks
npm run audit                             # repair the demo page
node src/cli.mjs --repo <public-git-url>  # audit index.html in a public repo
```

## Layout

| Path | What it is |
|---|---|
| `src/axe-reader.mjs` | Reads the engine's output and counts pass and fail per rule |
| `src/score.mjs` | Turns the counts into a 0–100 score |
| `src/browser-audit.mjs` | Runs axe-core in headless Chrome |
| `src/second-engine.mjs` | Runs HTML_CodeSniffer (the second engine) and translates its errors |
| `src/combined-audit.mjs` | Merges both engines' findings into one list |
| `src/browser-fixer.mjs` | Scripted repairs, applied to the exact element the engine reports |
| `src/loop.mjs` | Check, repair, re-check, repeat |
| `src/html-loop.mjs` | Wires the loop to one HTML page |
| `src/repo-audit.mjs` | Clones a public repo and runs the loop on one file |
| `runs/` | Repaired copies (ignored by git) |
| `demo-app/` | A page with six deliberate problems (five Level A, one Level AA) and an answer key |
| `tests/` | Tests written before the code they check |

## Real public repo tested

Chosen repo: [eruditewbt/eruditewbt.github.io](https://github.com/eruditewbt/eruditewbt.github.io) (MIT licence, a real personal site).

- Before: 3 Level A problems found by the two engines.
- Fixed automatically: a menu button whose label did not contain its visible word, and a form field with no label.
- Not fixed automatically: a "Sign in" link points to `#auth`, but no element with that id exists. The fix needs a person to decide: add a sign-in target, or remove the dead link.
- Result: NOT PASSED, with the reason shown. The tool does not claim a pass it did not earn.

## Status

- Level A stop rule: built and tested.
- Both engines run, and the loop uses both: built and tested.
- Demo page: all five planted Level A problems are found and fixed in one round.
- Public repo: tested on a real repo (above).
- Not built: AI-written fixes. All fixes are scripted, so the name "AI" in the project title is not yet earned by the build.
