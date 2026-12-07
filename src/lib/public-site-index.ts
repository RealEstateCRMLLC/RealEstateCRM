/**
 * Public-site URL index — single source of truth for which public URLs must be
 * discoverable by crawlers (sitemap) AND by the CDP console audit's dynamic-route
 * instance sweep.
 *
 * Why this exists: the dynamic families (`/site/[slug]`, `(websites)/[domain]`)
 * are DB/code-managed, so both the route walker and link scraping enumerate ZERO
 * instances of them. The 2026-12-02 route-manifest drift check found the whole
 * `/site/*` family unaudited (which is how the "Page Not Found" title bug hid),
 * and the instance registry in scripts/cdp-console-audit.mjs could only hardcode
 * the three agent seats. The sitemap is the public listing surface that closes
 * the loop: crawlers discover the pages, and the audit consumes its own
 * production sitemap.xml to discover concrete instances — no drift, no duplicate
 * registry to maintain.
 *
 * Pure and deterministic on purpose: the DB queries live in the caller
 * (src/app/sitemap.ts) so this file is unit-testable without a database.
 */

import { listAgentSeatSlugs } from './agent-seats.ts';

export type LandingPageRow = {
  slug: string;
  subdomain: string | null;
  workspaceId: string;
  updatedAt: Date;
};

export type BlogPostRow = {
  slug: string;
  workspaceId: string;
  updatedAt: Date;
};

export type PublicSiteEntry = {
  /** Root-relative public path, e.g. '/site/agent-hank-mendez'. */
  path: string;
  /** Source row's updatedAt when known (sitemap lastmod); absent for code seats. */
  lastModified?: Date;
  /** Which surface family this URL serves — for audit labeling and debugging. */
  kind: 'seat' | 'landing' | 'tenant-root' | 'blog-index' | 'blog-post';
};

/**
 * First path segments owned by real routes/param families. A LandingPage whose
 * subdomain collides with one of these would shadow (or be shadowed by) a real
 * route, so its tenant-path variants are skipped — its /site/<slug> canonical
 * is still emitted.
 */
const RESERVED_SEGMENTS = new Set([
  'api',
  'auth',
  'dashboard',
  'portal',
  'site',
  'sign',
  'universal',
  'trust-services',
  'trust-course',
  'workflows',
  'blog',
]);

export function buildPublicSiteIndex(opts: {
  landingPages: LandingPageRow[];
  blogPosts: BlogPostRow[];
}): PublicSiteEntry[] {
  const entries = new Map<string, PublicSiteEntry>();
  // First write wins: a LandingPage whose slug collides with an agent seat
  // (or vice versa) resolves to one page, so it must appear exactly once.
  const add = (entry: PublicSiteEntry) => {
    if (!entries.has(entry.path)) entries.set(entry.path, entry);
  };

  for (const slug of listAgentSeatSlugs()) add({ path: `/site/${slug}`, kind: 'seat' });

  for (const lp of opts.landingPages) {
    // /site/<slug> is the canonical share surface (ShareWidget shares exactly
    // this form) and the one robots.txt explicitly Allows.
    add({ path: `/site/${lp.slug}`, kind: 'landing', lastModified: lp.updatedAt });

    // Tenant-path variants: (websites)/[domain] resolves customDomain|subdomain|slug
    // as the first segment. customDomain values are deliberately NOT published as
    // path URLs — real custom domains arrive as Host headers (no nginx tenant-host
    // mapping exists yet), and advertising /{customDomain} paths would invent a
    // surface no link uses. subdomain ?? slug is the canonical tenant segment.
    const tenant = lp.subdomain || lp.slug;
    if (RESERVED_SEGMENTS.has(tenant)) continue;

    add({ path: `/${tenant}`, kind: 'tenant-root', lastModified: lp.updatedAt });
    add({ path: `/${tenant}/blog`, kind: 'blog-index', lastModified: lp.updatedAt });
    for (const post of opts.blogPosts) {
      if (post.workspaceId !== lp.workspaceId) continue;
      add({
        path: `/${tenant}/blog/${post.slug}`,
        kind: 'blog-post',
        lastModified: post.updatedAt,
      });
    }
  }

  return [...entries.values()];
}
