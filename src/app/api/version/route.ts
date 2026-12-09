import { NextResponse } from 'next/server';
import { getProjectVersion } from '@/lib/version';

/**
 * Public version-truth endpoint (v0.67.143).
 *
 * WHY: before this existed, "is prod running what I think it is?" could only be
 * answered from the deploy log or a local file comparison — probing /api/version
 * 404'd (found during the 2026-12-08 status sweep). Deploy verification tools,
 * smoke scripts, and any operator can now compare live vs local VERSION.md in a
 * single request.
 *
 * Public-by-design: the version string is not sensitive (it is in every commit
 * message and CHANGELOG heading). Deliberately exposes NOTHING else — no env
 * data, no build paths, no commit SHA (a SHA would fingerprint exact deploy
 * state, which this endpoint has no need to do).
 *
 * `no-store` is load-bearing: the whole point is live truth, and a cached
 * response would happily report a version older than what is actually running.
 */
export async function GET() {
  return NextResponse.json(
    { version: getProjectVersion() },
    { headers: { 'cache-control': 'no-store' } },
  );
}
