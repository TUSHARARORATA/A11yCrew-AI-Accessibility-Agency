// Finds the Chrome browser on this computer, so A11yCrew runs on macOS, Linux and Windows.
//
// Plain words: the engines need a real browser. You can point to one with the CHROME_PATH
// environment variable. If you do not, we look in the usual install places.

import { existsSync } from "node:fs";

const PLACES = {
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"],
  win32: [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ],
};

export function findChrome({ env = process.env, platform = process.platform, exists = existsSync } = {}) {
  if (env.CHROME_PATH && exists(env.CHROME_PATH)) return env.CHROME_PATH;
  const hit = (PLACES[platform] || []).find((p) => exists(p));
  if (hit) return hit;
  throw new Error(
    "Chrome was not found. Install Google Chrome, or set CHROME_PATH to its executable, for example: CHROME_PATH=/path/to/chrome npm run audit",
  );
}
