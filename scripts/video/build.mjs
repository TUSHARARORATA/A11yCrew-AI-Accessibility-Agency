// Joins the recorded frames and the Kokoro voice lines into docs/demo/a11ycrew-demo.mp4, writes the
// matching captions file, and saves one check frame from the middle of every spoken line.
//
//   node scripts/video/build.mjs      (after tts.py and record.mjs)

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const WORK = join(ROOT, "video-build");
const OUT = join(ROOT, "docs", "demo");
const CHECK = join(WORK, "check");
mkdirSync(OUT, { recursive: true });
mkdirSync(CHECK, { recursive: true });
const timeline = JSON.parse(readFileSync(join(WORK, "timeline.json"), "utf8"));
const lines = timeline.flatMap((s) => s.lines);
const total = timeline.reduce((n, s) => n + s.length, 0);
const mp4 = join(OUT, "a11ycrew-demo.mp4");

const args = ["-y", "-v", "error", "-framerate", "30", "-i", join(WORK, "frames", "%05d.jpg")];
for (const l of lines) args.push("-i", join(WORK, "voice", `${l.key}.wav`));
const delays = lines.map((l, i) => `[${i + 1}:a]adelay=${Math.round(l.start * 1000)}:all=1[a${i}]`).join(";");
const mix = `${lines.map((_, i) => `[a${i}]`).join("")}amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11[aout]`;
args.push("-filter_complex", `${delays};${mix}`, "-map", "0:v", "-map", "[aout]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
  "-c:a", "aac", "-b:a", "160k", "-shortest", mp4);
execFileSync("ffmpeg", args, { stdio: "inherit" });

const ts = (s) => {
  const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
};
const cues = timeline.flatMap((s) => s.captions);
writeFileSync(join(OUT, "a11ycrew-demo.vtt"), `WEBVTT\n\n${cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join("\n")}`);

for (const l of lines) {
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", ((l.start + l.end) / 2).toFixed(2), "-i", mp4, "-frames:v", "1", "-vf", "scale=640:-1", join(CHECK, `${l.key}.jpg`)]);
}
const dur = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4], { encoding: "utf8" }).trim();
console.log(`video ${mp4} (${Number(dur).toFixed(1)} s), ${cues.length} captions, ${lines.length} check frames in ${CHECK}`);
