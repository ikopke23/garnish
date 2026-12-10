#!/usr/bin/env node
// Guards against two classes of silent styling bug found in the Dec 2026 UI
// audit (see docs/ui-bug-log.md). Browsers drop both without any error:
//
//   1. var(--name) with no definition anywhere. The --g-* tokens were used
//      118 times but never declared, which left the import tab with white text
//      on a transparent background.
//   2. A length with a mistyped unit in an inline style, e.g. '-8cpx'. The
//      story banner's margin was ignored this way.
//
// Run: node scripts/check-css-vars.mjs   (also part of `bun run lint`)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'src');

// Variables set at runtime by libraries, not declared in our CSS.
const RUNTIME_PREFIXES = ['--tw-', '--radix-'];

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(SRC).filter(f => /\.(css|scss|tsx?|jsx?)$/.test(f));
const defined = new Set();
const uses = [];
const badUnits = [];

// Declarations: `--name:` in CSS, and `'--name':` / `"--name":` in TS style objects.
const DEF = /(?:^|[\s{;'"])(--[\w-]+)['"]?\s*:/gm;
// Uses: var(--name) or var(--name, fallback). A fallback still counts as a use
// because the token should exist. A fallback only hides the bug.
const USE = /var\(\s*(--[\w-]+)/g;
// Inline style string that looks like a length: '-8cpx', '12pz'.
const LENGTH = /['"](-?\d*\.?\d+)([a-z]+)['"]/g;
const UNITS = new Set([
  'px', 'em', 'rem', 'vh', 'vw', 'vmin', 'vmax', 'svh', 'lvh', 'dvh', 'svw', 'lvw', 'dvw',
  'ch', 'ex', 'lh', 'rlh', 'cm', 'mm', 'in', 'pt', 'pc', 'q', 'fr', 'deg', 'rad', 'turn',
  'ms', 's', 'x', 'dpi', 'dppx', 'cqw', 'cqh', 'cqi', 'cqb', 'cqmin', 'cqmax',
]);

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(DEF)) defined.add(m[1]);
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(USE)) uses.push({ name: m[1], file, line: i + 1 });
    if (/\.(tsx|jsx)$/.test(file)) {
      for (const m of line.matchAll(LENGTH)) {
        if (!UNITS.has(m[2])) badUnits.push({ value: m[0], file, line: i + 1 });
      }
    }
  });
}

// Tailwind @theme tokens like --color-primary are defined in index.css and are
// caught by DEF above. Anything else unknown is a bug.
const missing = uses.filter(
  u => !defined.has(u.name) && !RUNTIME_PREFIXES.some(p => u.name.startsWith(p)),
);

let failed = false;
if (missing.length) {
  failed = true;
  console.error(`✖ ${missing.length} use(s) of undefined CSS variables:`);
  for (const u of missing) console.error(`  ${relative(ROOT, u.file)}:${u.line}  ${u.name}`);
  console.error('  Define the token for every theme in src/index.css, or use an existing one.');
}
if (badUnits.length) {
  failed = true;
  console.error(`✖ ${badUnits.length} inline style length(s) with an unknown unit:`);
  for (const b of badUnits) console.error(`  ${relative(ROOT, b.file)}:${b.line}  ${b.value}`);
}
if (failed) process.exit(1);
console.log(`✓ CSS variables: ${new Set(uses.map(u => u.name)).size} used, all defined. Inline lengths OK.`);
