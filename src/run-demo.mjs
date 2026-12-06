// Runs the full A11yCrew loop on the demo page.
//
// The original demo file is only read, never written.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runHtmlLoop } from "./html-loop.mjs";

export async function runDemoLoop({ maxRounds = 3 } = {}) {
  const here = dirname(fileURLToPath(import.meta.url));
  const html = readFileSync(join(here, "..", "demo-app", "index.html"), "utf8");
  return runHtmlLoop({ html, maxRounds });
}
