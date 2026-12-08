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
  // v0.67.138 — React #310 trigger-B fix (cross-lane E2E, 2026-12-08).
  // The #310 storm on dashboard pages traced to legacy SERVER-SIDE redirect() stubs:
  // 15 pages (settings/*, chat, marketing/text-codes, reporting/analytics,
  // websites/builder, workflows/*) were thin route files whose only job was
  // redirect(...). A server redirect() renders through the App Router transition
  // path and re-triggers the known React dispatcher race (#310) on the landing
  // page — measured 3/3 crashes on settings/team + chat. Direct ?tab= URLs were
  // clean (A/B isolated with scripts/cdp-probe-tab.mjs).
  // HTTP-level redirects fire BEFORE any React render, so the crash path is gone
  // by construction. The stub pages stay on disk as unreachable fallbacks
  // (nondestructive). Wizard stubs (/dashboard/workflows/*) previously preserved
  // leadId/dealId/sessionId/recordId/listingId via workflowTabHref(); Next's
  // redirects() pass request query strings through, so behavior is identical —
  // verified post-deploy with cdp-probe-tab.mjs (param-retention assertion).
  async redirects() {
    const settingsTabs = ['ai-memory', 'ai-models', 'branding', 'email', 'integrations', 'mcp', 'team', 'voice'];
    const wizardSlugs = ['foreclosure-intake', 'listing-entry', 'marketing-media', 'offer-draft'];
    return [
      { source: '/dashboard/chat', destination: '/dashboard/inbox', permanent: false },
      { source: '/dashboard/marketing/text-codes', destination: '/dashboard/marketing?tab=text-codes', permanent: false },
      { source: '/dashboard/reporting/analytics', destination: '/dashboard/reporting', permanent: false },
      { source: '/dashboard/websites/builder', destination: '/dashboard/websites', permanent: false },
      ...settingsTabs.map((t) => ({
        source: `/dashboard/settings/${t}`,
        destination: `/dashboard/settings?tab=${t}`,
        permanent: false,
      })),
      ...wizardSlugs.map((s) => ({
        source: `/dashboard/workflows/${s}`,
        destination: `/dashboard/workflows?tab=${s}`,
        permanent: false,
      })),
    ];
  },
};

export default nextConfig;
