// Audits one public GitHub repo: clone a shallow copy, then run the loop on one HTML file in it.
//
// Plain words: "shallow clone" means we download only the latest version of the code, which is
// faster. We never push anything back. The fixes only change a scratch copy.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runHtmlLoop } from "./html-loop.mjs";

export async function runRepoLoop({ repoUrl, file = "index.html", maxRounds = 3 }) {
  const work = mkdtempSync(join(tmpdir(), "a11ycrew-repo-"));
  const clone = join(work, "repo");
  execFileSync("git", ["clone", "--depth", "1", "--quiet", repoUrl, clone], { stdio: "pipe" });

  const path = join(clone, file);
  if (!existsSync(path)) {
    throw new Error(`the repo has no file named ${file}`);
  }
  return runHtmlLoop({ html: readFileSync(path, "utf8"), maxRounds });
}
