import { test } from "node:test";
import assert from "node:assert/strict";
import { findChrome } from "../src/chrome.mjs";

test("CHROME_PATH wins when it points at a real file", () => {
  const path = findChrome({ env: { CHROME_PATH: "/custom/chrome" }, platform: "linux", exists: (p) => p === "/custom/chrome" });
  assert.equal(path, "/custom/chrome");
});

test("finds Chrome in the usual place on each operating system", () => {
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  assert.equal(findChrome({ env: {}, platform: "darwin", exists: (p) => p === mac }), mac);
  assert.equal(findChrome({ env: {}, platform: "linux", exists: (p) => p === "/usr/bin/google-chrome" }), "/usr/bin/google-chrome");
  const win = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  assert.equal(findChrome({ env: {}, platform: "win32", exists: (p) => p === win }), win);
});

test("when Chrome is missing, the error says exactly what to do", () => {
  assert.throws(
    () => findChrome({ env: {}, platform: "linux", exists: () => false }),
    /Chrome was not found.*CHROME_PATH/s,
  );
});
