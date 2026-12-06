<div align="center">

# A11yCrew: AI Accessibility Agency

**Audits a public repo, fixes a copy, re-tests with a second engine, and loops until automated WCAG Level A checks pass.**

Zyrelyx Global AI Hackathon · two engines (axe-core + HTML_CodeSniffer) · real Chrome · 49 tests

[**Open the live dashboard**](https://tushararorata.github.io/A11yCrew-AI-Accessibility-Agency/) ·
[**Watch the 2½-min demo**](https://youtu.be/F-RV4l1YA2I) ·
[**Pitch deck**](docs/A11yCrew-Pitch.pptx) ·
[**Run reports (JSON)**](docs/data)

<a href="https://youtu.be/F-RV4l1YA2I">
  <img src="docs/img/video-poster.jpg" alt="Demo video: A11yCrew finds and fixes five Level A problems on a demo page, then passes two real public repos" width="820">
</a>

<sub>▶ Click the picture to play the demo video (on YouTube with captions; the file is also in <a href="docs/demo/a11ycrew-demo.mp4"><code>docs/demo/a11ycrew-demo.mp4</code></a>). Every frame is the real dashboard, the real demo page and a real run.</sub>

</div>

---

## Contents

1. [The problem](#1-the-problem)
2. [What A11yCrew does](#2-what-a11ycrew-does)
3. [See it](#3-see-it)
4. [Try it in 60 seconds](#4-try-it-in-60-seconds)
5. [How it works](#5-how-it-works)
6. [Results on real repos](#6-results-on-real-repos)
7. [Project layout](#7-project-layout)
8. [Honest limits and next steps](#8-honest-limits-and-next-steps)
9. [Credits and third-party components](#9-credits-and-third-party-components)

---

## 1. The problem

| | |
|---|---|
| **95.9%** | of the top 1,000,000 home pages had detected WCAG 2 failures in 2026 |
| **56.1** | errors per home page on average, up 10.1% in a year |
| **53.1%** | of home pages have images with no alt text |
| **51.0%** | have form fields with no label |
| **46.3% / 30.6%** | have empty links / empty buttons |

<sub>Source: [WebAIM Million, 2026 report](https://webaim.org/projects/million/).</sub>

Five of the six most common failures are **Level A** problems: the most basic level, where a screen reader user simply cannot use the control. A machine can find them, and most of them have one known, safe fix. Nobody has time to fix them by hand on every repo.

## 2. What A11yCrew does

A11yCrew works like a small agency with four jobs:

| Step | What happens |
|---|---|
| **Audit** | Opens the page in a real Chrome browser and runs **two engines** written by different teams: `axe-core` and `HTML_CodeSniffer`. Each catches what the other misses. |
| **Fix a copy** | For each Level A problem, applies one known, safe repair to the exact element the engine points at, on a copy. The original repo is never touched. |
| **Re-test** | Both engines check the repaired copy again. |
| **Loop** | Repeats until no automated Level A rule fails, or stops at a round limit and says **NOT PASSED** instead of pretending. |

Repairs it knows today: page language, page title, image alt text, form labels, button and link names, iframe titles, label-in-name, dead in-page links, the old `align` attribute, duplicate ids, and forms with no submit button.

Every run is saved as a JSON report, and the [live dashboard](https://tushararorata.github.io/A11yCrew-AI-Accessibility-Agency/) shows each round: what failed, what was fixed, and what is left.

## 3. See it

| Live fix-progress dashboard | The demo page, before and after |
|---|---|
| [![Dashboard](docs/img/dashboard.jpg)](https://tushararorata.github.io/A11yCrew-AI-Accessibility-Agency/) | ![Before and after](docs/img/before-after.jpg) |
| **A real public repo, PASSED in 1 round** | **49 tests passing** |
| ![Terminal: real repo run](docs/img/terminal-real-repo.jpg) | ![Test results](docs/img/tests.jpg) |

<p align="center"><img src="docs/img/loop.gif" alt="Animation: before fixes 5 Level A problems, round 1 fixes them, both engines report 0, PASSED" width="720"></p>

## 4. Try it in 60 seconds

**No install:** open the [live dashboard](https://tushararorata.github.io/A11yCrew-AI-Accessibility-Agency/) and scroll through the three real runs.

**On your machine** (Node.js 20+ and Google Chrome; set `CHROME_PATH` if Chrome is somewhere unusual):

```bash
git clone https://github.com/TUSHARARORATA/A11yCrew-AI-Accessibility-Agency.git
cd A11yCrew-AI-Accessibility-Agency
npm install
npm run audit                                            # fix the demo page: 5 problems -> 0, PASSED
npm run audit -- --repo https://github.com/eruditewbt/eruditewbt.github.io.git   # a real public repo
npm test                                                 # 49 tests
```

Each run prints every round and saves `runs/<time>/fixed.html` and `runs/<time>/report.json`.

## 5. How it works

```mermaid
flowchart LR
  repo[Public repo or page] --> open[Open in real Chrome]
  open --> axe[axe-core]
  open --> htmlcs[HTML_CodeSniffer]
  axe --> merge[Merge Level A findings]
  htmlcs --> merge
  merge -->|failures| fix[Repair a copy]
  fix --> open
  merge -->|zero failures| pass[PASSED + report.json]
  merge -->|round limit| fail[NOT PASSED + what is left]
  pass --> dash[Live dashboard]
```

- **Built test-first.** Every repair rule has a test that was written before the code. Real sites taught us bugs (pages that add elements with scripts, both engines reporting the same element), and each one now has a test.
- **Repairs go onto the page's own markup.** The fixer reads the live page, then applies repairs to a copy loaded without scripts, so scripts never duplicate content. For an iframe that only a script creates (like a sign-in widget), the copy gets a tiny script that titles it as it appears.
- **Each element is repaired once,** even when both engines report it.
- **Built with:** Node.js, Puppeteer, Chrome, axe-core 4.14, HTML_CodeSniffer, Kokoro (offline voice for the demo video).

## 6. Results on real repos

| Run | Level A problems before | Repairs | After | Rounds |
|---|---|---|---|---|
| Demo page (5 planted problems) | 5 | 5 | **0, PASSED** | 1 |
| [eruditewbt/eruditewbt.github.io](https://github.com/eruditewbt/eruditewbt.github.io) | 3 (dead link, unlabeled fields, label-in-name) | 3 | **0, PASSED** | 1 |
| [lovnishverma/lovnishverma.github.io](https://github.com/lovnishverma/lovnishverma.github.io) | 3 (untitled iframe, unlabeled fields, empty link) | 8 | **0, PASSED** | 1 |

"Problems" are distinct failing rules; one rule can cover several elements, so repairs can be higher. The original repos were never changed: we work on a copy and link to the source. The full round-by-round reports are in [`docs/data`](docs/data). The dashboard itself passes A11yCrew's own check with 0 Level A findings.

## 7. Project layout

| Path | What it is |
|---|---|
| `src/cli.mjs` | Command line: `npm run audit`, `--repo <url>`, `--export <name>` |
| `src/browser-audit.mjs` | Runs axe-core in headless Chrome |
| `src/second-engine.mjs` | Runs HTML_CodeSniffer and maps its errors to rules |
| `src/combined-audit.mjs` | Merges both engines' Level A findings |
| `src/browser-fixer.mjs` | Scripted repairs, applied to the exact element reported |
| `src/loop.mjs`, `src/html-loop.mjs` | Audit, repair, re-test, repeat |
| `src/repo-audit.mjs` | Clones a public repo and runs the loop |
| `src/report.mjs` | Turns a run into the JSON report the dashboard reads |
| `docs/` | Live dashboard (GitHub Pages), run data, images, deck, demo video |
| `scripts/make-media.mjs`, `scripts/make-deck.py` | Rebuild the screenshots, GIF, thumbnail and deck from the real runs |
| `scripts/video/` | Rebuild the demo video: Kokoro voice, frame-by-frame recording, captions |
| `demo-app/` | A demo page with planted problems and an answer key |
| `tests/` | 49 tests, written before the code they check |

## 8. Honest limits and next steps

- **PASSED means the automated Level A checks pass.** It does not prove a page is fully accessible. Some problems need a person, and Level AA problems (like contrast) are reported but do not stop the loop.
- **Repairs are rule-based today, not AI-written.** Text it adds (alt text, labels) comes from file names, placeholders and field names, so a person should review it.
- **It never pushes to the audited repo.** It saves a repaired copy and a report.
- **One page per run** (the repo's `index.html` by default).

Next: AI-written alt text and labels (reviewed by a person), opening a pull request on the audited repo with the fixes, Level AA rules, and multi-page crawling.

## 9. Credits and third-party components

A11yCrew's own code (the loop, the fixer, the engine merge, the reports, the dashboard, the tests) was written for this hackathon. It builds on these open-source projects:

| Component | Version | Licence | Used for |
|---|---|---|---|
| [axe-core](https://github.com/dequelabs/axe-core) (Deque) | 4.14.1 | MPL-2.0 | First accessibility engine |
| [HTML_CodeSniffer](https://github.com/squizlabs/HTML_CodeSniffer) (Squiz Labs) | 2.5.1 | BSD-3-Clause | Second accessibility engine |
| [puppeteer-core](https://github.com/puppeteer/puppeteer) (Google) | 23.11.1 | Apache-2.0 | Driving headless Chrome |
| Google Chrome | system install | Google terms | The real browser pages are checked in |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (hexgrad), voice `af_heart` | kokoro 0.9.4 | Apache-2.0 | Offline narration for the demo video |
| [FFmpeg](https://ffmpeg.org/) | 9.0.1 | LGPL/GPL | Building the demo video |
| [python-pptx](https://github.com/scanny/python-pptx) | 1.0.2 | MIT | Building the pitch deck |

- **Audited repos:** [eruditewbt/eruditewbt.github.io](https://github.com/eruditewbt/eruditewbt.github.io) and [lovnishverma/lovnishverma.github.io](https://github.com/lovnishverma/lovnishverma.github.io), used as public test targets. They were never changed; we link to them instead of copying them.
- **Problem figures:** [WebAIM Million, 2026 report](https://webaim.org/projects/million/).
- **AI assistance:** code, tests and documents were written with help from Cursor, an AI coding assistant.

---

<sub>MIT licence · built by Tushar Arora for the Zyrelyx Global AI Hackathon</sub>
