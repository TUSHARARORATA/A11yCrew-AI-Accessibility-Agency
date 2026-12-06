"""Build the pitch deck (docs/A11yCrew-Pitch.pptx) from the real saved runs and screenshots.

    python3 scripts/make-deck.py        (needs python-pptx: pip install python-pptx)

Every result on the slides is read from docs/data/*.json and demo-run/test-output.txt,
so the deck can never drift from the dashboard. Images come from docs/img/ (scripts/make-media.mjs).
"""
import json
import re
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "docs" / "img"
OUT = ROOT / "docs" / "A11yCrew-Pitch.pptx"
RUNS = [json.loads(p.read_text()) for p in sorted((ROOT / "docs" / "data").glob("*.json"))]
TESTS = re.search(r"^ℹ pass (\d+)", (ROOT / "demo-run" / "test-output.txt").read_text(), re.M).group(1)
REPO = "github.com/TUSHARARORATA/A11yCrew-AI-Accessibility-Agency"
DASH = "tushararorata.github.io/A11yCrew-AI-Accessibility-Agency"

BG = RGBColor(11, 18, 32)
CARD = RGBColor(17, 26, 46)
WHITE = RGBColor(232, 238, 252)
MUTED = RGBColor(169, 182, 211)
BLUE = RGBColor(125, 211, 252)
GREEN = RGBColor(74, 222, 128)
RED = RGBColor(252, 165, 165)
FONT = "Arial"

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide():
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = BG
    return s


def text(s, x, y, w, h, value, size=20, color=WHITE, bold=False, align=PP_ALIGN.LEFT):
    box = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.word_wrap = True
    for i, line in enumerate(value.split("\n")):
        p = frame.paragraphs[0] if i == 0 else frame.add_paragraph()
        p.alignment = align
        run = p.add_run()
        run.text = line
        run.font.size, run.font.bold, run.font.name = Pt(size), bold, FONT
        run.font.color.rgb = color
    return box


def links(s, x, y, w, h, rows, size=20):
    """One line per (label, shown text, address); the shown text is a real clickable link."""
    frame = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    frame.word_wrap = True
    for i, (label, shown, address) in enumerate(rows):
        p = frame.paragraphs[0] if i == 0 else frame.add_paragraph()
        for part, url in ((label, None), (shown, address)):
            run = p.add_run()
            run.text = part
            run.font.size, run.font.name = Pt(size), FONT
            run.font.color.rgb = BLUE if url else MUTED
            if url:
                run.hyperlink.address = url
                run.font.underline = True


def card(s, x, y, w, h, title, body, title_color=BLUE):
    shape = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = CARD
    shape.line.color.rgb = RGBColor(38, 50, 77)
    text(s, x + 0.25, y + 0.2, w - 0.5, 0.6, title, 22, title_color, True)
    text(s, x + 0.25, y + 0.85, w - 0.5, h - 1.0, body, 16, MUTED)


def heading(s, value, sub=None):
    text(s, 0.7, 0.45, 12, 0.9, value, 36, WHITE, True)
    if sub:
        text(s, 0.7, 1.2, 12, 0.6, sub, 18, MUTED)


# 1. Title
s = slide()
text(s, 0.9, 2.0, 11, 1.4, "A11yCrew", 80, WHITE, True)
text(s, 0.9, 3.4, 11, 0.8, "AI Accessibility Agency", 32, BLUE)
text(s, 0.9, 4.4, 11.5, 1.2, "Audits a public repo, fixes a copy, re-tests with a second engine,\nand loops until automated WCAG Level A checks pass.", 22, MUTED)
text(s, 0.9, 6.3, 11.5, 0.5, f"Live dashboard: {DASH}", 16, GREEN)

# 2. Problem
s = slide()
heading(s, "The web is still broken for screen reader users", "WebAIM Million 2026: the top 1,000,000 home pages")
card(s, 0.7, 1.9, 3.8, 2.2, "95.9%", "of home pages have detected WCAG 2 failures (up from 94.8% in 2025)", RED)
card(s, 4.75, 1.9, 3.8, 2.2, "56.1", "accessibility errors per home page on average (up 10.1%)", RED)
card(s, 8.8, 1.9, 3.8, 2.2, "5 of top 6", "most common failures are the Level A problems A11yCrew repairs", GREEN)
text(s, 0.7, 4.45, 12, 2.2,
     "Missing alt text 53.1%   |   Missing form labels 51%   |   Empty links 46.3%\n"
     "Empty buttons 30.6%   |   Missing page language 13.5%   |   (Low contrast 83.9% is Level AA, reported only)",
     18, WHITE)
text(s, 0.7, 6.6, 12, 0.5, "Source: WebAIM, \"The WebAIM Million: The 2026 report\", webaim.org/projects/million", 13, MUTED)

# 3. Solution: the loop
s = slide()
heading(s, "The loop", "Check, repair a copy, check again, repeat until Level A passes")
steps = [
    ("1. Audit", "Real Chrome browser, two engines from different teams: axe-core and HTML_CodeSniffer."),
    ("2. Fix a copy", "Repairs only the elements the engines point at. The original repo is never changed."),
    ("3. Re-test", "Both engines check the repaired copy again."),
    ("4. Loop", "Stops at zero Level A failures. At the round limit it says NOT PASSED instead of pretending."),
]
for i, (t, b) in enumerate(steps):
    card(s, 0.7 + i * 3.05, 2.1, 2.85, 3.4, t, b)

# 4. Live dashboard
s = slide()
heading(s, "Live fix-progress dashboard", f"Every real run, round by round: {DASH}")
s.shapes.add_picture(str(IMG / "dashboard-runs.jpg"), Inches(2.6), Inches(1.85), height=Inches(5.35))

# 5. Results
s = slide()
heading(s, "Results: real runs, both engines agree", "Numbers read from the saved run reports")
for i, r in enumerate(RUNS):
    name = "Our demo page" if r["kind"] == "demo" else re.sub(r"\.git$", "", r["target"].replace("https://github.com/", ""))
    fixes = sum(step.get("fixesApplied", 0) for step in r["timeline"])
    verdict = "PASSED" if r["passed"] else "NOT PASSED"
    card(s, 0.7 + i * 4.05, 1.9, 3.85, 2.3, verdict, f"{name}\n{r['summary']['failingBefore']} Level A problem types -> {r['summary']['failingAfter']}\n{fixes} element repairs in {r['rounds']} round(s)", GREEN if r["passed"] else RED)
s.shapes.add_picture(str(IMG / "before-after.jpg"), Inches(2.4), Inches(4.4), height=Inches(2.9))

# 6. How it is built
s = slide()
heading(s, "How it is built")
card(s, 0.7, 1.6, 5.9, 2.4, "Engineering", f"Node.js, Puppeteer, headless Chrome\naxe-core + HTML_CodeSniffer\n{TESTS} automated tests, written test-first")
card(s, 6.8, 1.6, 5.9, 2.4, "Safe by design", "Works on a copy, never pushes to the audited repo\nRepairs the page's own markup, not what scripts add\nTwelve repair rules, each with a test")
card(s, 0.7, 4.25, 12.0, 2.5, "Bugs real repos taught us (all fixed, all tested)",
     "Engines describe elements differently from the source text, so repairs target the element in the browser.\n"
     "Saving a page after its scripts ran duplicated script content; repairs now go onto the original markup.\n"
     "Widgets that appear late (sign-in iframes) get titled by a tiny runtime patch.")

# 7. Honest limits and next
s = slide()
heading(s, "Honest limits and what is next")
card(s, 0.7, 1.6, 5.9, 4.6, "Limits we state openly", "PASSED means all automated Level A checks pass, not full accessibility.\nRepair text comes from file and field names; a person should review it.\nLevel AA (like contrast) is reported, not repaired.", RED)
card(s, 6.8, 1.6, 5.9, 4.6, "Next", "AI-written repairs for alt text and labels, reviewed by a person.\nOpen a pull request on the audited repo.\nLevel AA repairs, starting with contrast.\niOS and Android screens.", GREEN)

# 8. Links
s = slide()
text(s, 0.9, 1.8, 11, 1.2, "A11yCrew", 64, WHITE, True)
text(s, 0.9, 3.0, 11, 0.7, "Loops until automated Level A checks pass.", 26, BLUE)
links(s, 0.9, 3.9, 11.5, 1.8, [
    ("Live dashboard: ", DASH, "https://" + DASH),
    ("Code: ", REPO, "https://" + REPO),
    ("Demo video: ", "v1.0 release page (video, captions, deck)", f"https://{REPO}/releases/tag/v1.0"),
])
text(s, 0.9, 5.8, 11.5, 1.0, "Open source under the MIT licence: anyone may use and change it, keeping the credit.\nThank you.", 18, MUTED)

theme = prs.slide_master.part.part_related_by(RT.THEME)
theme._blob = re.sub(rb"(<a:(?:hlink|folHlink)>\s*<a:srgbClr val=\")[0-9A-Fa-f]{6}", rb"\g<1>7DD3FC", theme.blob)
prs.save(OUT)
print(f"Deck written: {OUT.relative_to(ROOT)} ({len(prs.slides)} slides)")
