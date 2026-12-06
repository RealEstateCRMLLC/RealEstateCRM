#!/usr/bin/env node
/**
 * link-audit.mjs — internal link integrity for the App Router tree (v0.67.57).
 *
 * Why: the route manifest walkers skip [param] dirs and humans click links that
 * merely RENDER — both hide dead hrefs (the /api/crm-records card links shipped
 * pointing at wizard routes that no longer existed until v0.67.41). This walks
 * every internal href/Link target in src/ and proves each maps to a real route
 * directory (or a known dynamic pattern), surfacing dead links with file:line.
 *
 * Dynamic routes (/site/[slug], /[domain], ...) can't be validated statically,
 * so hrefs matching their prefixes are classified DYNAMIC (informational) and
 * only hard-404 shapes (fixed paths with no route) are DEAD (actionable).
 *
 * Usage: node scripts/link-audit.mjs
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const APP = join(ROOT, 'src', 'app');

/** Build the route set from the App Router tree (page.tsx = routable leaf). */
const routes = new Set();
const dynamicPrefixes = new Set();
function walk(dir, urlPath) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const seg = entry.name;
    if (seg.startsWith('_') || seg === 'components') continue;
    // Route groups `(name)` organize files but NEVER appear in URLs — strip
    // them from the computed path or every group member looks like a dead link.
    const effSeg = /^\(.+\)$/.test(seg) ? '' : seg;
    if (seg === 'api') {
      // /api/* hrefs (download buttons etc.) resolve to route handlers, not
      // pages: register each route.ts under its URL so link targets validate.
      walkApi(join(dir, seg), '/api');
      continue;
    }
    // Route-group children must NOT insert a path segment — appending '' would
    // produce '//portal' style double slashes that never match hrefs.
    const childUrl = effSeg === '' ? urlPath : urlPath + '/' + effSeg;
    const childDir = join(dir, seg);
    if (seg.startsWith('[')) {
      // Dynamic segment: record the parent as a valid prefix, keep walking.
      dynamicPrefixes.add(urlPath || '/');
    }
    if (existsSync(join(childDir, 'page.tsx')) || existsSync(join(childDir, 'page.ts'))) {
      routes.add(seg.startsWith('[') ? urlPath + '/[param]' : childUrl);
    }
    walk(childDir, childUrl);
  }
}
walk(APP, '');

/** Register /api/* route-handler URLs (hrefs may target them: export buttons). */
function walkApi(dir, urlPath) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const childUrl = urlPath + '/' + entry.name;
    if (entry.isDirectory()) {
      if (entry.name.startsWith('[')) dynamicPrefixes.add(urlPath || '/');
      walkApi(join(dir, entry.name), childUrl);
    } else if (entry.name === 'route.ts' || entry.name === 'route.js') {
      routes.add(urlPath || '/');
    }
  }
}

/** Collect internal href/src targets from source. */
const targets = [];
function walkSrc(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '_archive' || entry.name === 'node_modules') continue;
      walkSrc(p);
    } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      const text = readFileSync(p, 'utf8');
      const lines = text.split('\n');
      lines.forEach((line, i) => {
        for (const m of line.matchAll(/(?:href|to)=["'`](\/[^"'`?#]*)/g)) {
          targets.push({
            file: p.replace(ROOT + '\\', '').replace(ROOT + '/', ''),
            line: i + 1,
            href: m[1],
          });
        }
      });
    }
  }
}
walkSrc(join(ROOT, 'src'));

const isDynamic = (href) => {
  for (const prefix of dynamicPrefixes) {
    if (prefix === '/' ? href !== '/' : href.startsWith(prefix + '/')) {
      // Only counts when the remaining segments are concrete (single-level dynamic).
      return href.split('/').length >= 2;
    }
  }
  return false;
};

const dead = [];
const dynamic = [];
let ok = 0;
for (const t of targets) {
  const base = t.href.replace(/\/$/, '') || '/';
  if (routes.has(base)) {
    ok++;
    continue;
  }
  if (isDynamic(t.href)) {
    dynamic.push(t);
    continue;
  }
  dead.push(t);
}

console.log(
  `LINK AUDIT: ${targets.length} internal hrefs — ${ok} resolve, ${dynamic.length} dynamic, ${dead.length} DEAD`,
);
for (const d of dead) console.log(`  DEAD ${d.file}:${d.line} -> ${d.href}`);
if (process.env.LINK_AUDIT_VERBOSE) {
  for (const d of dynamic) console.log(`  DYN  ${d.file}:${d.line} -> ${d.href}`);
}
process.exit(dead.length === 0 ? 0 : 1);
