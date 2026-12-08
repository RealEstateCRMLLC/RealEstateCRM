#!/usr/bin/env node
// bump-version.mjs — origin-aware version bump (parallel-lane collision mitigation)
//
// WHY: two lanes work this checkout in parallel and both used to compute
// "next version" from their LOCAL base only. Three cycles in a row
// (v0.67.99 x2, v0.67.101 x2) both lanes chose the same number and the
// push collided, costing a merge + collision-resolution cycle each time.
// This tool makes every bump consult origin first: next = max(all visible) + 1,
// so whichever lane bumps second automatically lands above the first.
//
// Usage:
//   node deploy/bump-version.mjs          # patch bump (default)
//   node deploy/bump-version.mjs 0.68.0   # explicit version
//
// Writes: VERSION.md, package.json "version", and prepends a CHANGELOG
// heading (newest-first convention — entries go at the TOP of CHANGELOG.md
// and HANDOFF.md; the v0.67.100 cycle caught append-at-bottom drift via the
// version-truth gate).
//
// Offline fallback: if `git fetch` fails, bumps from local versions only and
// warns loudly — never silently pretends it saw origin.

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, opts = {}) =>
  execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });

const parse = (s) => {
  const m = String(s).match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};
const fmt = (v) => v.join('.');
const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);

// ---- gather every visible version ------------------------------------------
const candidates = [];
const add = (label, raw) => {
  const v = parse(raw ?? '');
  if (v) candidates.push({ label, v });
};

const verMd = readFileSync(path.join(ROOT, 'VERSION.md'), 'utf8').trim();
add('VERSION.md (local)', verMd);
add('package.json (local)', JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);

// Fetch origin (and the upstream parent fork — the collision class survived
// THREE resolutions because this repo's lanes push to TWO remotes and the tool
// only consulted one; v0.67.104 hardening); tolerate offline but never hide it.
for (const remote of ['origin', 'upstream']) {
  try {
    sh(`git fetch ${remote} main --quiet`);
  } catch {
    console.warn(`⚠ git fetch ${remote} failed — its versions not seen (offline fallback)`);
  }
  try { add(`VERSION.md (${remote}/main)`, sh(`git show ${remote}/main:VERSION.md`)); } catch { /* not fatal */ }
  try {
    add(`package.json (${remote}/main)`, JSON.parse(sh(`git show ${remote}/main:package.json`)).version);
  } catch { /* not fatal */ }
}


// ---- compute next -----------------------------------------------------------
const explicit = process.argv[2];
let next;
if (explicit) {
  next = parse(explicit);
  if (!next || fmt(next) !== explicit) {
    console.error(`✗ explicit version must look like X.Y.Z, got: ${explicit}`);
    process.exit(1);
  }
} else {
  const top = candidates.reduce((a, b) => (cmp(a.v, b.v) >= 0 ? a : b));
  next = [top.v[0], top.v[1], top.v[2] + 1];
  console.log(`floor: ${top.label} = ${fmt(top.v)}`);
}
for (const c of candidates) console.log(`  seen: ${c.label} = ${fmt(c.v)}`);

// ---- write -----------------------------------------------------------------
const version = fmt(next);
writeFileSync(path.join(ROOT, 'VERSION.md'), version + '\n');

const pkgPath = path.join(ROOT, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.version = version;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

// CHANGELOG heading at TOP (newest-first). The body is the author's to fill.
const logPath = path.join(ROOT, 'CHANGELOG.md');
const log = readFileSync(logPath, 'utf8');
const date = new Date().toISOString().slice(0, 10);
const heading = `## v${version} (${date})\n`;
if (log.startsWith(heading)) {
  console.log('CHANGELOG heading already present — leaving as-is');
} else {
  writeFileSync(logPath, heading + '\n' + log);
}

console.log(`bumped ${verMd} -> ${version}`);
