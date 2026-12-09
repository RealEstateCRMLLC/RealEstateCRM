import { NextResponse } from 'next/server';
import { buildOpenApiSpec } from '@/lib/openapi';

/**
 * Public OpenAPI starter endpoint (v0.1) — /api/docs/openapi
 *
 * WHY: the API had no machine-readable reference; probing /api/docs 404'd. This
 * serves a curated OpenAPI 3.0 document over the endpoints verified to exist (see
 * `src/lib/openapi.ts` + VERIFIED_BASELINE.md). It is a STARTER, not full coverage.
 *
 * Public-by-design: the spec documents already-public route shapes and reveals no
 * secrets, no env values, no internal paths. Like /api/version, `no-store` is
 * load-bearing — a cached spec would describe an older API than the one running,
 * which is exactly the drift this endpoint exists to prevent.
 */
export async function GET() {
  return NextResponse.json(buildOpenApiSpec(), {
    headers: { 'cache-control': 'no-store' },
  });
}
