// Turns the spoken lines into readable caption chunks with times, for burned-in captions and the .vtt file.

const READABLE = [
  [/\[([^\]]+)\]\(\/[^)]*\/\)/g, "$1"],
  [/W C A G/g, "WCAG"],
  [/H T M L/g, "HTML"],
  [/axe core/g, "axe-core"],
  [/twenty twenty six/g, "2026"],
  [/Ninety five point nine percent/g, "95.9%"],
  [/fifty six errors/g, "56 errors"],
  [/forty nine tests/g, "49 tests"],
];

export function readable(text) {
  return READABLE.reduce((s, [re, to]) => s.replace(re, to), text);
}

// Split one spoken line into chunks of at most ~12 words, timed by their share of the characters.
export function chunks(text, start, end, maxWords = 12) {
  const words = readable(text).split(/\s+/);
  const parts = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const sentenceEnd = /[.:,]$/.test(w) && cur.length >= 5;
    if (cur.length >= maxWords || (sentenceEnd && cur.length >= 7) || /[.]$/.test(w)) { parts.push(cur.join(" ")); cur = []; }
  }
  if (cur.length) parts.push(cur.join(" "));
  const total = parts.reduce((n, p) => n + p.length, 0);
  let t = start;
  return parts.map((p) => {
    const d = ((end - start) * p.length) / total;
    const c = { text: p, start: t, end: t + d };
    t += d;
    return c;
  });
}
