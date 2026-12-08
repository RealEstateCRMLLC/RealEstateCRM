import { MetadataRoute } from 'next';
import prisma from '@/lib/prisma';
import { buildPublicSiteIndex } from '@/lib/public-site-index';

/**
 * Dynamic sitemap for all public-facing routes.
 *
 * Why: without a sitemap, search engines can't discover agent websites,
 * listing pages, or blog posts. This covers the portal, multi-tenant
 * websites, and blog — the three surfaces that need indexing. Dashboard
 * routes are intentionally excluded (they require auth).
 *
 * v0.67.94: the sitemap is now the PUBLIC SITES INDEX the 2026-12-02 drift
 * check asked for — it enumerates the DB/code-managed dynamic families
 * (/site/<slug> agent seats + LandingPage rows, /<tenant> roots and blogs)
 * so crawlers can reach them and the CDP console audit can discover concrete
 * instances to sweep (see scripts/cdp-console-audit.mjs). Pure URL assembly
 * lives in src/lib/public-site-index.ts (unit-pinned); this file only fetches.
 *
 * force-dynamic: the entries come from the live DB — a build-time snapshot
 * would freeze the sitemap at whatever rows existed during `next build`.
 */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://excellegacyrealtygroup.site';

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    {
      url: baseUrl + '/portal',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: baseUrl + '/universal',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: baseUrl + '/trust-services',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: baseUrl + '/trust-course',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: baseUrl + '/auth/signin',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ];

  // Public property sites are generated per-domain at request time.
  // A webhook from the website builder should re-submit this sitemap
  // to Google/Bing when new sites or listings publish.
  //
  // A DB failure must never 500 the sitemap (crawlers treat that as "site gone")
  // — degrade to the static routes and log loudly instead.
  let dynamicEntries: MetadataRoute.Sitemap = [];
  try {
    const [landingPages, blogPosts] = await Promise.all([
      prisma.landingPage.findMany({
        select: { slug: true, subdomain: true, workspaceId: true, updatedAt: true },
      }),
      prisma.blogPost.findMany({
        where: { isPublished: true },
        select: { slug: true, workspaceId: true, updatedAt: true },
      }),
    ]);
    dynamicEntries = buildPublicSiteIndex({ landingPages, blogPosts }).map((entry) => ({
      url: baseUrl + entry.path,
      // lastmod is only emitted when a real row timestamp backs it (code-registered
      // agent seats have no row — an invented date is worse than none).
      ...(entry.lastModified ? { lastModified: entry.lastModified } : {}),
      changeFrequency: entry.kind === 'blog-post' ? 'weekly' : 'monthly',
      priority: entry.kind === 'seat' || entry.kind === 'landing' ? 0.7 : 0.5,
    }));
  } catch (err) {
    console.error('[sitemap] public-site index query failed — serving static routes only', err);
  }

  return [...staticRoutes, ...dynamicEntries];
}
