import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  typescript: {
    // v0.67.83: enforcement ON. The 42-error type debt is fully retired
    // (campaign v0.67.79-82, tsc now 0), so the build gate can and should
    // fail on any new type error instead of shipping past it. Flip back to
    // true only as a temporary, documented unblock.
    ignoreBuildErrors: false,
  },
  // Pin the workspace root explicitly. Next 16 Turbopack otherwise walks up
  // and picks up unrelated lockfiles in parent directories (pnpm-workspace.yaml
  // in ~/workspace), which breaks module resolution for the app directory.
  turbopack: {
    root: path.join(__dirname),
  },
  // Keep submodule apps out of the main bundle — they are independent
  // projects mounted as git submodules, not Next.js route groups.
  outputFileTracingRoot: path.join(__dirname),

  // LEGACY REDIRECT STUBS → HTTP-level redirects (v0.67.137).
  //
  // WHY: these paths used to be thin `page.tsx` stubs that called the server-side
  // `redirect()`. That threw NEXT_REDIRECT during the RSC render, and the resulting
  // 307 → target re-render RACED the client hydration of the target page, producing
  // a deterministic Minified React error #310 ("rendered more hooks than the previous
  // render") on every legacy bookmark / deep link — proven A/B via
  // scripts/cdp-probe-tab.mjs (stub crashed, direct ?tab= URL clean). Moving the
  // redirect here makes the 307 fire at the HTTP layer BEFORE any React render, so
  // there is no render/hydration race at all. Query strings pass through, so the
  // workflows CRM prefill (leadId/dealId/sessionId/recordId/listingId) is preserved
  // (verified live post-deploy).
  //
  // These are deprecated paths kept only for bookmarks/external links. The
  // `if (!session) redirect('/api/auth/signin')` auth guards on /dashboard,
  // /dashboard/settings and /dashboard/agent-websites are intentionally NOT here —
  // they must stay as server-side session checks.
  async redirects() {
    return [
      // Static legacy → consolidated tab (no query preservation needed).
      { source: '/dashboard/chat', destination: '/dashboard/inbox', permanent: false },
      { source: '/dashboard/marketing/text-codes', destination: '/dashboard/marketing?tab=text-codes', permanent: false },
      { source: '/dashboard/reporting/analytics', destination: '/dashboard/reporting', permanent: false },
      { source: '/dashboard/settings/ai-memory', destination: '/dashboard/settings?tab=ai-memory', permanent: false },
      { source: '/dashboard/settings/ai-models', destination: '/dashboard/settings?tab=ai-models', permanent: false },
      { source: '/dashboard/settings/branding', destination: '/dashboard/settings?tab=branding', permanent: false },
      { source: '/dashboard/settings/email', destination: '/dashboard/settings?tab=email', permanent: false },
      { source: '/dashboard/settings/integrations', destination: '/dashboard/settings?tab=integrations', permanent: false },
      { source: '/dashboard/settings/mcp', destination: '/dashboard/settings?tab=mcp', permanent: false },
      { source: '/dashboard/settings/team', destination: '/dashboard/settings?tab=team', permanent: false },
      { source: '/dashboard/settings/voice', destination: '/dashboard/settings?tab=voice', permanent: false },
      { source: '/dashboard/websites/builder', destination: '/dashboard/websites', permanent: false },
      // Workflow wizard legacy stubs → consolidated ?tab= (source query preserved by
      // Next, so the CRM prefill params survive; matches workflowTabHref's target).
      { source: '/dashboard/workflows/foreclosure-intake', destination: '/dashboard/workflows?tab=foreclosure-intake', permanent: false },
      { source: '/dashboard/workflows/listing-entry', destination: '/dashboard/workflows?tab=listing-entry', permanent: false },
      { source: '/dashboard/workflows/marketing-media', destination: '/dashboard/workflows?tab=marketing-media', permanent: false },
      { source: '/dashboard/workflows/offer-draft', destination: '/dashboard/workflows?tab=offer-draft', permanent: false },
    ];
  },
};

export default nextConfig;
