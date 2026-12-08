/**
 * Shared public-origin helper (v0.67.108).
 *
 * Why: the sitemap (src/app/sitemap.ts) and every `generateMetadata` builder need
 * the same canonical origin. Before this, the sitemap carried the expression inline
 * and the public surfaces carried NO canonical/og:url at all (live-measured 2026-12-08:
 * seat pages and tenant/blog pages returned zero canonical and zero og:url tags).
 * Now that the sitemap doubles as the crawlable instance registry, self-referential
 * canonicals are the missing half of the SEO story.
 *
 * NOTE: keep this the single source for absolute public URLs. If the deployment
 * origin ever changes, change it HERE (or set NEXT_PUBLIC_APP_URL in the deploy env).
 */
export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://excellegacyrealtygroup.site';

/**
 * Default social-preview image (v0.67.109). The public surfaces declare
 * `twitter.card: summary_large_image` but shipped ZERO og:image (an invalid
 * combination — platforms fall back to whatever they scrape). The branded
 * header is the closest available asset to the 2:1 social ratio; per-page
 * images can override it later (blog post imageUrl already exists in schema).
 */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/brand/excel-legacy-header.jpg`;
