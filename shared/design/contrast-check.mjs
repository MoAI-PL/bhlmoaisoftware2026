// Sprawdza kontrast par kolorów z tokens.css w obu motywach.
// Uruchomienie: node shared/design/contrast-check.mjs
// Tekst wymaga ≥ 7:1 (WCAG AAA), obramowania i fokus ≥ 3:1 (elementy nietekstowe).
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

// Wyciąga zmienne kolorów z pierwszego bloku pasującego do selektora.
function readBlock(selectorStart) {
  const start = css.indexOf(selectorStart);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--c-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
}

const light = readBlock(":root {");
const themes = { jasny: light, ciemny: { ...light, ...readBlock(':root[data-theme="dark"]') } };

// Względna luminancja wg WCAG 2.x
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

let failed = 0;
for (const [name, t] of Object.entries(themes)) {
  const pairs = [
    ["--c-text", "--c-bg", 7],
    ["--c-text", "--c-surface", 7],
    ["--c-text-muted", "--c-bg", 7],
    ["--c-text-muted", "--c-surface", 7],
    ["--c-border", "--c-bg", 3],
    ["--c-focus", "--c-bg", 3],
  ];
  // Każda para --c-on-X na tle --c-X
  for (const key of Object.keys(t)) {
    if (key.startsWith("--c-on-")) pairs.push([key, key.replace("--c-on-", "--c-"), 7]);
  }
  console.log(`\nMotyw ${name}:`);
  for (const [fg, bg, min] of pairs) {
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`${ok ? "OK " : "ŹLE"} ${r.toFixed(2).padStart(5)}:1 (min ${min}) ${fg} na ${bg}`);
  }
}
console.log(failed ? `\nNiezgodnych par: ${failed}` : "\nWszystkie pary spełniają wymagania.");
process.exit(failed ? 1 : 0);
