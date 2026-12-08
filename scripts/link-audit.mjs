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
        // v0.67.94: the old regex required a quote IMMEDIATELY after href=, so every
        // JSX expression-container template literal (href={`/${domain}/blog`} — the
        // dominant form in this codebase) was INVISIBLE to the audit. That blind spot
        // is exactly how the tenant-blog /blog/<slug> 404 shipped past a green audit.
        // `\{?` admits the JSX brace; template literals are captured TO THEIR CLOSING
        // BACKTICK (interpolations may contain quotes/ternary '?'), then normalized.
        for (const m of line.matchAll(
          /(?:href|to)=\{?(?:"(\/[^"?#]*)"|'(\/[^'?#]*)'|`(\/[^`]*)`)/g,
        )) {
          const raw = m[1] ?? m[2] ?? (m[3] !== undefined ? normalizeTemplateHref(m[3]) : '');
          if (!raw) continue;
          targets.push({
            file: p.replace(ROOT + '\\', '').replace(ROOT + '/', ''),
            line: i + 1,
            href: raw,
          });
        }
      });
    }
  }
}
walkSrc(join(ROOT, 'src'));

/**
 * Cut query/hash from a template-literal href WITHOUT mangling interpolations.
 *
 * The ternary form (href={`/workflows/${wf.type === 'X' ? 'a' : 'b'}?sessionId=${id}`})
 * contains a '?' INSIDE the interpolation, so a naive split('?') cuts mid-expression.
 * Mask the ${...} blocks, cut, restore. Limitation (documented, accepted): a nested
 * '}' inside an interpolation breaks the naive brace scan — no such href exists in
 * this codebase.
 */
function normalizeTemplateHref(raw) {
  const parts = [];
  const masked = raw.replace(/\$\{[^}]*\}/g, (m) => {
    parts.push(m);
    return `\u0000${parts.length - 1}\u0000`;
  });
  const noQuery = masked.split('?')[0].split('#')[0];
  return noQuery.replace(/\u0000(\d+)\u0000/g, (_, i) => parts[Number(i)]);
}

// An href segment that is a template interpolation (`${post.slug}`) or a JSX
// expression (`{domain}`) can evaluate to anything — treat it as a wildcard.
const isWildSegment = (seg) => seg.includes('${') || /^\{[^}]*\}$/.test(seg);

/**
 * Can this href ever land on this route?
 *
 * Replaces the old prefix test, which had two failure modes: (1) a root-level
 * [param] family (`(websites)/[domain]` -> prefix '/') made EVERY unmatched href
 * look "dynamic" (informational) — the DEAD detector was effectively neutered;
 * (2) shape-blind prefix matching let `/blog/${post.slug}` look like `/{domain}/blog`.
 *
 * Segment rules (conservative-but-honest):
 *  - lengths must match (template interpolation never spans '/' in practice here);
 *  - a route [param] slot accepts any non-empty href segment;
 *  - a route literal slot requires an EQUAL literal — or a wild segment whose
 *    interpolation TEXT MENTIONS that literal (the ternary-of-route-names form,
 *    e.g. `${wf.type === 'X' ? 'offer-draft' : 'listing-entry'}` under
 *    /workflows/offer-draft). An interpolation that never mentions the literal
 *    (${post.slug} under a /blog literal slot) is judged a MISMATCH — the rule
 *    that catches the tenant-blog /blog/<slug> bug while keeping the portal's
 *    ternary href classified as live.
 */
function matchesRouteShape(href, route) {
  const hs = href.split('/');
  const rs = route.split('/');
  if (hs.length !== rs.length) return false;
  return hs.every((h, i) => {
    const r = rs[i];
    if (r.startsWith('[')) return h !== '';
    if (!isWildSegment(h)) return h === r;
    return h.includes(r); // ternary-of-literals: the interpolation must mention the literal
  });
}

// Root-level [param] families (the '(websites)/[domain]' wildcard resolves any
// single segment) mean a CONCRETE href like '/blog' cannot be proven dead
// statically... but it also cannot be proven live — it only resolves if a DB row
// claims that name. Those shapes get a REVIEW line (printed by default) instead
// of hiding in the verbose bucket.
const rootWildcardRoutes = [...routes].filter(
  (r) => r.split('/').length === 2 && r.split('/')[1].startsWith('['),
);

const dead = [];
const dynamic = [];
const review = [];
let ok = 0;
for (const t of targets) {
  const base = t.href.replace(/\/$/, '') || '/';
  if (routes.has(base)) {
    ok++;
    continue;
  }
  const matches = [...routes].some((r) => matchesRouteShape(t.href, r));
  if (matches) {
    // Concrete hrefs that match ONLY through a root wildcard are DB-dependent:
    // report for review instead of trusting them silently.
    const onlyRootWildcard =
      !isWildSegment(t.href.split('/').filter(Boolean)[0] || '') &&
      rootWildcardRoutes.some((r) => matchesRouteShape(t.href, r));
    if (onlyRootWildcard) review.push(t);
    else dynamic.push(t);
    continue;
  }
  dead.push(t);
}

console.log(
  `LINK AUDIT: ${targets.length} internal hrefs — ${ok} resolve, ${dynamic.length} dynamic, ` +
    `${review.length} review (root-wildcard-only), ${dead.length} DEAD`,
);
for (const d of review)
  console.log(
    `  REVIEW ${d.file}:${d.line} -> ${d.href}  (resolves only if a DB row claims the name)`,
  );
for (const d of dead) console.log(`  DEAD ${d.file}:${d.line} -> ${d.href}`);
if (process.env.LINK_AUDIT_VERBOSE) {
  for (const d of dynamic) console.log(`  DYN  ${d.file}:${d.line} -> ${d.href}`);
}
process.exit(dead.length === 0 ? 0 : 1);
