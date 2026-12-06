// Records every frame of the demo video from the real dashboard, the real demo page and a real CLI run.
//
//   node scripts/video/record.mjs      (after tts.py has written video-build/durations.json)
//
// Frame by frame at 30 fps: each frame puts the real page into its state at that moment (scroll,
// typed text, lines shown), draws the caption, and screenshots it. Unchanged frames are hard links,
// so timing is exact. Writes video-build/frames/*.jpg and video-build/timeline.json for build.mjs.

import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync, linkSync, rmSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { findChrome } from "../../src/chrome.mjs";
import { chunks } from "./captions.mjs";

const ROOT = process.cwd();
const WORK = join(ROOT, "video-build");
const FRAMES = join(WORK, "frames");
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
const DUR = JSON.parse(readFileSync(join(WORK, "durations.json"), "utf8"));
const LINES = JSON.parse(readFileSync(join(WORK, "lines.json"), "utf8"));
const FPS = 30, LEAD = 0.5, GAP = 0.6, TAIL = 0.7;

const MOUNTS = { "/scenes/": "scripts/video/scenes", "/build/": "video-build", "/": "docs" };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".css": "text/css" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const [prefix, dir] = Object.entries(MOUNTS).find(([p]) => path.startsWith(p));
  const file = normalize(join(ROOT, dir, path.slice(prefix.length) || "index.html"));
  if (!file.startsWith(join(ROOT, dir)) || !existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const moveY = (t, t0, ms, from, to) => Math.round(from + (to - from) * ease((t - t0) / (ms / 1000)));
const headingY = (page, text) =>
  page.evaluate((text) => {
    const all = [...document.querySelectorAll("h1,h2,h3"), ...document.querySelectorAll("a")];
    const h = all.find((el) => el.textContent.includes(text));
    return h ? Math.round(h.getBoundingClientRect().top + scrollY - 40) : 0;
  }, text);
const DASH = { width: 1280, height: 720, deviceScaleFactor: 1.5 };
const dashboard = (p) => p.goto(`${BASE}/`, { waitUntil: "networkidle0" });
const card = async (p, img) => {
  await p.setContent(`<!doctype html><html lang="en"><title>card</title><body style="margin:0;background:#0b1020;overflow:hidden">
<img id="c" alt="" src="${BASE}${img}" style="width:100vw;height:100vh;display:block"></body></html>`, { waitUntil: "load" });
};
const zoom = (p, t) => p.evaluate((s) => (document.getElementById("c").style.transform = `scale(${s})`), (1 + 0.004 * t).toFixed(4));
const scroll = (p, y) => p.evaluate((y) => scrollTo(0, y), y);
const term = (p, state) => p.evaluate((s) => show(s), state);
const typed = (cmd, t, t0, perChar = 0.035) => cmd.slice(0, Math.max(0, Math.floor((t - t0) / perChar)));
const savedLines = (file) => readFileSync(join(ROOT, "demo-run", file), "utf8").trim().split("\n");

// The live run: our CLI really audits and repairs the demo page now; its output is what the scene shows.
console.log("running the CLI on the demo page...");
const liveOut = execFileSync(process.execPath, ["src/cli.mjs", "demo-app/index.html"], { cwd: ROOT, encoding: "utf8" })
  .trim().split("\n");
const realRepo = savedLines("audit-real-repo.txt");
const tests = savedLines("test-output.txt").slice(-15);

const SCENES = [
  { id: "intro", lines: ["intro1"], prep: (p) => card(p, "/img/video-poster.jpg"), frame: (p, t) => zoom(p, t) },
  { id: "hero", vp: DASH, lines: ["intro2"], prep: dashboard,
    frame: (p, t, at) => scroll(p, moveY(t, at[0] + 2.5, 4000, 0, 420)) },
  { id: "problem", lines: ["prob1", "prob2", "prob3"], prep: (p) => p.goto(`${BASE}/scenes/problem.html`),
    frame: (p, t, at) => p.evaluate((c) => (document.body.className = c), t < at[1] ? "stage1" : t < at[2] ? "stage2" : "stage3") },
  { id: "how", vp: DASH, lines: ["sol1"], prep: async (p, s) => { await dashboard(p); s.y = await headingY(p, "How it works"); },
    frame: (p, t, at, s) => scroll(p, moveY(t, 0.6, 2500, s.y - 500, s.y)) },
  { id: "demo", vp: { width: 960, height: 540, deviceScaleFactor: 2 }, lines: ["live0"], prep: (p) => p.goto(`${BASE}/data/demo-before.html`, { waitUntil: "networkidle0" }) },
  { id: "run", lines: ["live1", "live2"], prep: (p) => p.goto(`${BASE}/scenes/terminal.html`),
    frame: (p, t) => {
      const cmd = "npm run audit -- demo-app/index.html";
      const t0 = 0.3, ran = t0 + cmd.length * 0.035 + 0.6;
      return term(p, { title: "A11yCrew: live run on the demo page", cmd: typed(cmd, t, t0) + (t > ran ? " " : ""),
        lines: t < ran + 2.2 ? [] : liveOut.slice(0, Math.floor((t - ran - 2.2) / 1.3) + 1), cursor: Math.floor(t * 2) % 2 === 0 });
    } },
  { id: "compare", vp: DASH, lines: ["exp1"], prep: async (p) => { await dashboard(p); await scroll(p, await headingY(p, "before and after")); } },
  { id: "realrepo", lines: ["real1"], prep: (p) => p.goto(`${BASE}/scenes/terminal.html`),
    frame: (p, t) => {
      const cmd = "npm run audit -- --repo https://github.com/eruditewbt/eruditewbt.github.io.git";
      const ran = 0.2 + cmd.length * 0.02 + 0.3;
      return term(p, { title: "A11yCrew: a real public repo (recorded output)", cmd: typed(cmd, t, 0.2, 0.02) + (t > ran ? " " : ""),
        lines: t < ran ? [] : realRepo.slice(0, Math.floor((t - ran) / 0.5) + 1), cursor: Math.floor(t * 2) % 2 === 0 });
    } },
  { id: "runs", vp: DASH, lines: ["real2", "real3"], prep: async (p, s) => {
      await dashboard(p); s.a = await headingY(p, "Real public repo: eruditewbt"); s.b = await headingY(p, "lovnishverma"); },
    frame: (p, t, at, s) => scroll(p, moveY(t, at[0] + 4.2, 1800, s.a, s.b)) },
  { id: "dash", vp: DASH, lines: ["dash1"], prep: async (p, s) => {
      await dashboard(p); s.a = await headingY(p, "Results at a glance"); s.b = await headingY(p, "Every run, round by round"); },
    frame: (p, t, at, s) => scroll(p, moveY(t, 2.6, 2500, s.a, s.b)) },
  { id: "tests", lines: ["prf1"], prep: (p) => p.goto(`${BASE}/scenes/terminal.html`),
    frame: (p, t) => term(p, { title: "A11yCrew: test suite (recorded output)", cmd: typed("npm test", t, 0.2) + (t > 0.8 ? " " : ""),
      lines: t < 0.8 ? [] : tests.slice(0, Math.floor((t - 0.8) / 0.25) + 1), cursor: Math.floor(t * 2) % 2 === 0 }) },
  { id: "arch", lines: ["arch1"], prep: (p) => card(p, "/build/slide6.png"), frame: (p, t) => zoom(p, t) },
  { id: "limits", vp: DASH, lines: ["lim1"], prep: async (p) => { await dashboard(p); await scroll(p, await headingY(p, "Honest limits")); } },
  { id: "outro", lines: ["out1"], prep: (p) => card(p, "/img/video-poster.jpg"), frame: (p, t) => zoom(p, t) },
];

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, args: ["--hide-scrollbars"] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
const timeline = [];
let clock = 0, n = 0, shots = 0;
for (const s of SCENES) {
  const at = [];
  let t = LEAD;
  for (const k of s.lines) { at.push(t); t += DUR[k] + GAP; }
  const length = t - GAP + TAIL;
  const caps = s.lines.flatMap((k, i) => chunks(LINES[k], at[i], at[i] + DUR[k]));
  timeline.push({ id: s.id, start: clock, length, lines: s.lines.map((k, i) => ({ key: k, start: clock + at[i], end: clock + at[i] + DUR[k] })),
    captions: caps.map((c) => ({ ...c, start: clock + c.start, end: clock + c.end })) });
  const state = {};
  await page.setViewport(s.vp || { width: 1920, height: 1080, deviceScaleFactor: 1 });
  await s.prep(page, state);
  const CAPPX = Math.round(40 / ((s.vp || {}).deviceScaleFactor || 1));
  await page.evaluate((CAP) => {
    const c = document.createElement("div");
    c.id = "a11ycrew-caption";
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = `position:fixed;left:50%;bottom:${CAP * 1.1}px;transform:translateX(-50%);max-width:80vw;padding:${CAP * 0.35}px ${CAP * 0.75}px;border-radius:12px;` +
      `background:rgba(0,0,0,.82);color:#fff;font:600 ${CAP}px/1.35 system-ui,-apple-system,sans-serif;text-align:center;z-index:2147483647;display:none`;
    document.body.append(c);
  }, CAPPX);
  await new Promise((r) => setTimeout(r, 300));
  let lastKey = null, lastFile = null;
  const frames = Math.round(length * FPS);
  for (let i = 0; i < frames; i++) {
    const tt = i / FPS;
    if (s.frame) await s.frame(page, tt, at, state);
    const cap = caps.find((c) => tt >= c.start && tt < c.end)?.text || "";
    await page.evaluate((cap) => {
      const c = document.getElementById("a11ycrew-caption");
      c.textContent = cap;
      c.style.display = cap ? "block" : "none";
    }, cap);
    const key = await page.evaluate(() => `${scrollY}|${document.body.innerHTML.length}|${document.body.className}|${document.getElementById("c")?.style.transform || ""}|${document.getElementById("a11ycrew-caption").textContent}|${document.querySelector(".cursor")?.className || ""}|${document.getElementById("out")?.textContent || ""}`);
    const file = join(FRAMES, `${String(n++).padStart(5, "0")}.jpg`);
    if (key === lastKey) linkSync(lastFile, file);
    else { await page.screenshot({ path: file, type: "jpeg", quality: 88 }); shots++; lastKey = key; lastFile = file; }
  }
  console.log(`scene ${s.id}: ${length.toFixed(1)} s, ${frames} frames`);
  clock += length;
}
writeFileSync(join(WORK, "timeline.json"), JSON.stringify(timeline, null, 1));
console.log(`total ${clock.toFixed(1)} s, ${n} frames, ${shots} screenshots`);
await browser.close();
server.close();
