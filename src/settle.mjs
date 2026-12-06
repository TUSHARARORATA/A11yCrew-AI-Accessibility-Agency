// Opens a page and waits a moment for it to settle.
//
// Plain words: many pages add things a moment after they load (sign-in buttons, embeds, icon
// fonts). If we check at the very instant of "load", we might miss them, or catch them by luck.
// Waiting about a second makes every check see the same finished page.

const SETTLE_MS = 1000;

export async function openSettled(page, url) {
  await page.goto(url, { waitUntil: "load" });
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
}
