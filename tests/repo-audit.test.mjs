import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runRepoLoop } from "../src/repo-audit.mjs";

// A stand-in for a public GitHub repo: a local git repo holding the broken demo page.
// The real run uses a public URL; the test uses a local copy so no network is needed.
const here = dirname(fileURLToPath(import.meta.url));
const demoFile = join(here, "..", "demo-app", "index.html");

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), "fake-public-repo-"));
  copyFileSync(demoFile, join(dir, "index.html"));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: dir, stdio: "pipe" });
  git("init", "-q");
  git("add", "index.html");
  git("commit", "-q", "-m", "broken demo page");
  return dir;
}

test("a public repo is cloned, audited and repaired in a scratch copy, and the source repo is untouched", async () => {
  const repo = makeRepo();
  const before = readFileSync(join(repo, "index.html"), "utf8");

  const out = await runRepoLoop({ repoUrl: `file://${repo}`, file: "index.html", maxRounds: 3 });

  assert.equal(out.passed, true);
  assert.ok(out.rounds <= 3);
  assert.ok(out.fixedHtml.includes('<html lang="en">'));
  assert.equal(readFileSync(join(repo, "index.html"), "utf8"), before);
});

test("a repo without the requested file is an error, not a guess", async () => {
  const repo = makeRepo();
  await assert.rejects(runRepoLoop({ repoUrl: `file://${repo}`, file: "missing.html", maxRounds: 3 }), /missing\.html/);
});
