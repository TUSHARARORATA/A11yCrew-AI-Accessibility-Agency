// Makes every image the README, Devpost and the deck use, from the real saved runs.
//
//   node scripts/make-media.mjs
//
// Writes to docs/img/: hero, dashboard, before/after, terminal run, tests, the loop GIF,
// the Devpost thumbnail (1200x800, 3:2) and gallery images (1200x800).

import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { findChrome } from "../src/chrome.mjs";

const ROOT = process.cwd();
const IMG = join(ROOT, "docs", "img");
mkdirSync(IMG, { recursive: true });
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const STYLE = `body{margin:0;background:#0b1220;color:#e8eefc;font-family:-apple-system,Helvetica,Arial,sans-serif}
.term{font-family:Menlo,monospace;background:#020617;border:2px solid #26324d;border-radius:16px;padding:30px 34px;white-space:pre-wrap;line-height:1.55}
.g{color:#4ade80}.r{color:#fca5a5}.c{color:#7dd3fc}.m{color:#a9b6d3}`;
const colour = (text) =>
  esc(text)
    .replace(/^(PASSED.*)$/gm, '<span class="g">$1</span>')
    .replace(/(\d+ Level A rule\(s\) failing \(.*\))/g, '<span class="r">$1</span>')
    .replace(/(0 Level A rule\(s\) failing)/g, '<span class="g">$1</span>')
    .replace(/(fixed: .*)$/gm, '<span class="c">$1</span>');

const demoRun = readFileSync("demo-run/audit-demo.txt", "utf8").trim().split("\n").slice(0, 5).join("\n");
const realRun = readFileSync("demo-run/audit-real-repo.txt", "utf8").trim().split("\n").slice(0, 5).join("\n");
const testLines = readFileSync("demo-run/test-output.txt", "utf8").split("\n");
const testSummary = testLines.filter((l) => /^ℹ (tests|pass|fail)/.test(l)).join("\n");
const testNames = testLines.filter((l) => l.startsWith("✔")).slice(0, 9).map((l) => l.replace(/\s*\([\d.]+ms\)$/, "")).join("\n");

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
const tab = await browser.newPage();

async function shotHtml(html, file, width, height) {
  await tab.setViewport({ width, height });
  await tab.setContent(html, { waitUntil: "load" });
  await tab.screenshot({ path: join(IMG, file), type: file.endsWith(".jpg") ? "jpeg" : "png", quality: file.endsWith(".jpg") ? 90 : undefined });
}
async function shotUrl(url, file, width, height, clipTop = 0) {
  await tab.setViewport({ width, height });
  await tab.goto(url, { waitUntil: "load" });
  await new Promise((r) => setTimeout(r, 600));
  if (clipTop) await tab.evaluate((y) => window.scrollTo(0, y), clipTop);
  await tab.screenshot({ path: join(IMG, file), type: "jpeg", quality: 90 });
}
const page = (body) => `<html><head><meta charset="utf-8"><style>${STYLE}</style></head><body>${body}</body></html>`;
const termSlide = (title, cmd, text, size = 26) =>
  page(`<div style="padding:50px 60px"><div style="font-size:38px;font-weight:700;color:#7dd3fc;margin-bottom:22px">${esc(title)}</div><div class="term" style="font-size:${size}px"><span class="g">$ ${esc(cmd)}</span>\n${colour(text)}</div></div>`);

try {
  const dash = pathToFileURL(join(ROOT, "docs", "index.html")).href;

  // Dashboard views.
  await shotUrl(dash, "dashboard.jpg", 1440, 900);
  const runsTop = await tab.evaluate(() => document.getElementById("runs").getBoundingClientRect().top + window.scrollY - 70);
  await shotUrl(dash, "dashboard-runs.jpg", 1440, 900, runsTop);

  // The demo page before and after, side by side, rendered from the saved files.
  const before = readFileSync("docs/data/demo-before.html", "utf8");
  const after = readFileSync("docs/data/demo-after.html", "utf8");
  const frame = (html) => `<iframe srcdoc="${esc(html).replace(/"/g, "&quot;")}" style="width:100%;height:430px;border:0;background:#fff;border-radius:10px"></iframe>`;
  await shotHtml(
    page(`<div style="padding:40px 50px"><div style="display:grid;grid-template-columns:1fr 1fr;gap:30px">
      <div><div style="font-size:32px;font-weight:700;color:#fca5a5;margin-bottom:12px">Before: 5 Level A problems</div>${frame(before)}</div>
      <div><div style="font-size:32px;font-weight:700;color:#4ade80;margin-bottom:12px">After round 1: 0 problems</div>${frame(after)}</div></div>
      <div style="font-size:24px;color:#a9b6d3;margin-top:22px">Same look for sighted users. Now a screen reader hears a language, alt text, a label, a button name and a link name.</div></div>`),
    "before-after.jpg",
    1440,
    660,
  );

  // Terminal runs and tests.
  await shotHtml(termSlide("The loop on our demo page", "npm run audit", demoRun), "terminal-demo.jpg", 1440, 620);
  await shotHtml(termSlide("The loop on a real public repo", "npm run audit -- --repo <url>", realRun, 22), "terminal-real-repo.jpg", 1440, 620);
  await shotHtml(termSlide("Built test-first", "npm test", `${testNames}\n...\n${testSummary}`, 20), "tests.jpg", 1440, 760);

  // The loop as a GIF: the terminal output appears line by line, ending on PASSED.
  const frames = mkdtempish();
  const lines = demoRun.split("\n");
  for (let i = 1; i <= lines.length; i += 1) {
    await shotHtml(termSlide("A11yCrew loop", "npm run audit", lines.slice(0, i).join("\n")), `../../${relFrames(frames)}/f${String(i).padStart(2, "0")}.png`, 1200, 560);
  }
  const gif = join(IMG, "loop.gif");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "0.8", "-i", join(frames, "f%02d.png"), "-vf", "fps=8,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse", "-loop", "0", gif]);
  rmSync(frames, { recursive: true, force: true });

  // Devpost thumbnail and video poster.
  const brand = (w, h, title, sub) =>
    page(`<div style="width:${w}px;height:${h}px;background:linear-gradient(135deg,#0b1220,#1e3a8a);display:flex;flex-direction:column;justify-content:center;padding:0 ${Math.round(w * 0.075)}px;box-sizing:border-box;position:relative">
      <div style="font-size:${Math.round(w * 0.093)}px;font-weight:800;line-height:1">A11yCrew</div>
      <div style="font-size:${Math.round(w * 0.037)}px;color:#7dd3fc;margin:${Math.round(h * 0.03)}px 0 ${Math.round(h * 0.05)}px">${title}</div>
      <div style="display:flex;gap:16px;font-size:${Math.round(w * 0.026)}px;font-weight:600">
        <span style="background:#166534;padding:10px 22px;border-radius:12px">Audit</span>
        <span style="background:#166534;padding:10px 22px;border-radius:12px">Fix a copy</span>
        <span style="background:#334155;padding:10px 22px;border-radius:12px">Re-test</span>
        <span style="background:#166534;padding:10px 22px;border-radius:12px">Loop to PASSED</span></div>
      <div style="position:absolute;bottom:${Math.round(h * 0.06)}px;left:${Math.round(w * 0.075)}px;font-size:${Math.round(w * 0.022)}px;color:#cbd5e1">${sub}</div></div>`);
  await shotHtml(brand(1200, 800, "AI Accessibility Agency", "Two engines. Real browser. Stops only when Level A checks pass."), "thumbnail.png", 1200, 800);
  await shotHtml(
    brand(1920, 1080, "AI Accessibility Agency: 3 real runs, 3 PASSED", "&#9654; Play the 2-minute demo"),
    "video-poster.jpg",
    1920,
    1080,
  );
} finally {
  await browser.close();
}

// Gallery images for Devpost: 1200x800 (3:2) versions of the main screenshots.
for (const name of ["dashboard", "before-after", "terminal-real-repo", "tests"]) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(IMG, `${name}.jpg`), "-vf", "scale=1200:800:force_original_aspect_ratio=decrease,pad=1200:800:(ow-iw)/2:(oh-ih)/2:color=0x0b1220", join(IMG, `gallery-${name}.jpg`)]);
}
console.log("Media written to docs/img/");

function mkdtempish() {
  const dir = join(ROOT, "video-build", "frames");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}
function relFrames(dir) {
  return dir.replace(ROOT + "/", "");
}
