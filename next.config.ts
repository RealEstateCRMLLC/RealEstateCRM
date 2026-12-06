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
};

export default nextConfig;
