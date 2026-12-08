import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPublicSiteIndex,
  type LandingPageRow,
  type BlogPostRow,
} from '../src/lib/public-site-index.ts';
import { listAgentSeatSlugs } from '../src/lib/agent-seats.ts';

// Pins for the v0.67.94 public sites index: the sitemap-driven dynamic-route
// instance registry (TODO "dynamic route instance registry") and the tenant-blog
// dead-link fix it surfaced. The 2026-12-02 drift check showed DB/code-managed
// families (/site/*, /[domain]) were invisible to both crawlers and the audit.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const lp = (over: Partial<LandingPageRow> = {}): LandingPageRow => ({
  slug: 'demo-site',
  subdomain: null,
  workspaceId: 'ws1',
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  ...over,
});
const post = (over: Partial<BlogPostRow> = {}): BlogPostRow => ({
  slug: 'market-update',
  workspaceId: 'ws1',
  updatedAt: new Date('2026-12-02T00:00:00Z'),
  ...over,
});

test('index enumerates seats and LandingPage slugs under /site/*', () => {
  const entries = buildPublicSiteIndex({ landingPages: [lp()], blogPosts: [] });
  const paths = entries.map((e) => e.path);
  for (const slug of listAgentSeatSlugs())
    assert.ok(paths.includes(`/site/${slug}`), `seat ${slug}`);
  assert.ok(paths.includes('/site/demo-site'), 'LandingPage slug published');
});

test('tenant-path family is emitted with subdomain preferred over slug', () => {
  const withSub = buildPublicSiteIndex({
    landingPages: [lp({ subdomain: 'homes' })],
    blogPosts: [post()],
  });
  const paths = withSub.map((e) => e.path);
  assert.ok(paths.includes('/homes'), 'tenant root');
  assert.ok(paths.includes('/homes/blog'), 'blog index');
  assert.ok(paths.includes('/homes/blog/market-update'), 'blog post');
  assert.ok(
    !paths.includes('/demo-site'),
    'slug not duplicated when subdomain claims the tenant path',
  );
});

test('subdomain-less pages fall back to slug as the tenant segment', () => {
  const paths = buildPublicSiteIndex({ landingPages: [lp()], blogPosts: [post()] }).map(
    (e) => e.path,
  );
  assert.ok(paths.includes('/demo-site'));
  assert.ok(paths.includes('/demo-site/blog/market-update'));
});

test('blog posts stay inside their workspace and reserved names are skipped', () => {
  const entries = buildPublicSiteIndex({
    landingPages: [
      lp({ slug: 'portal', subdomain: 'dashboard' }),
      lp({ slug: 'other', workspaceId: 'ws2' }),
    ],
    blogPosts: [post()],
  });
  const paths = entries.map((e) => e.path);
  assert.ok(paths.includes('/site/portal'), 'canonical /site/<slug> survives the collision');
  // Neither 'dashboard' (subdomain) nor 'portal' (slug) may claim a real route's path.
  assert.ok(!paths.includes('/dashboard'));
  assert.ok(!paths.includes('/portal/blog'));
  // ws2 page must not carry ws1's post.
  assert.ok(!paths.includes('/other/blog/market-update'));
});

test('seat/landing slug collisions dedupe to a single entry', () => {
  const seat = listAgentSeatSlugs()[0];
  const entries = buildPublicSiteIndex({ landingPages: [lp({ slug: seat })], blogPosts: [] });
  assert.equal(entries.filter((e) => e.path === `/site/${seat}`).length, 1);
});

test('tenant blog cards link tenant-scoped (the fixed /blog/<slug> 404 class)', () => {
  const src = readFileSync(
    path.join(ROOT, 'src', 'app', '(websites)', '[domain]', 'blog', 'page.tsx'),
    'utf8',
  );
  assert.ok(
    src.includes('href={`/${domain}/blog/${post.slug}`}'),
    'blog cards must link /${domain}/blog/${post.slug}',
  );
  assert.ok(!/href=\{?[`'"]\/blog\//.test(src), 'no bare /blog/ hrefs (root /blog has no route)');
});

test('link-audit stays green on the tree it guards (hard gate, exit 0, 0 DEAD)', () => {
  const out = execFileSync(process.execPath, ['scripts/link-audit.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /0 DEAD/, 'link-audit must report zero dead hrefs');
});

test('console audit consumes the sitemap as its instance registry', () => {
  const src = readFileSync(path.join(ROOT, 'scripts', 'cdp-console-audit.mjs'), 'utf8');
  assert.ok(src.includes('fetchSitemapPaths'), 'sitemap discovery must exist');
  assert.ok(src.includes('/sitemap.xml'), 'must fetch the production sitemap');
  assert.ok(src.includes('(sitemap extra)'), 'must sweep pattern-less sitemap URLs (blog family)');
  // The no-sitemap fallback instances live in scripts/cdp-dynamic-instances.json
  // (manifest-driven since v0.67.110; this pin formerly asserted a hardcoded
  // seat list inside the script itself). Fallback must track the code registry
  // — drift = silent coverage loss when the sitemap is down. The manifest is
  // also drift-pinned directly by tests/cdp-dynamic-instances.test.mts.
  const manifest = JSON.parse(
    readFileSync(path.join(ROOT, 'scripts', 'cdp-dynamic-instances.json'), 'utf8'),
  );
  for (const slug of listAgentSeatSlugs()) {
    assert.ok(
      manifest.instances['/site/*'].includes(slug),
      `manifest fallback list must include ${slug}`,
    );
  }
});
