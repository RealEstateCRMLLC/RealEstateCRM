/**
 * cp-auth-wall.test.mts — source pins for the ContentPlanner auth wall
 * (apps/contentplanner/apps/web/src/middleware.ts).
 *
 * WHY these pins exist: the wall was DEAD in production (2026-12-08 — every
 * matched path served 200 anonymously) because the matcher only listed bare
 * paths while the app serves under basePath "/contentplanner". The wall is
 * also deliberately provider-gated (it must not brick the UI while CP sign-in
 * is unconfigured — main-repo OWNER_DECISIONS #4). Both behaviors are easy to
 * regress silently because the passthrough case LOOKS healthy: everything
 * still returns 200. These pins make the intent machine-checked.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not new URL().pathname — on Windows the latter yields
// "/C:/..." and path.resolve then prepends another drive prefix ("C:\\C:\\...").
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(
  path.join(ROOT, 'apps', 'contentplanner', 'apps', 'web', 'src', 'middleware.ts'),
  'utf8',
);

test('CP wall matcher lists BOTH bare and /contentplanner-prefixed forms', () => {
  for (const p of ['dashboard', 'settings', 'finance', 'campaigns', 'ai-studio']) {
    assert.ok(
      SRC.includes(`"/${p}/:path*"`),
      `bare matcher form missing for /${p} (nginx may strip the mount before middleware)`,
    );
    assert.ok(
      SRC.includes(`"/contentplanner/${p}/:path*"`),
      `mounted matcher form missing for /contentplanner/${p} (basePath may be retained)`,
    );
  }
});

test('CP wall is provider-gated on the same sentinel as its auth.ts', () => {
  // The GitHub provider in apps/web/src/lib/auth.ts is included only when
  // GITHUB_ID && GITHUB_SECRET are set; the wall must key off that same
  // "sign-in is possible" signal — never unconditional (would brick the UI)
  // and never absent (would leave the exposure undocumented).
  assert.ok(SRC.includes('GITHUB_ID'), 'wall must gate on GITHUB_ID presence');
  assert.ok(SRC.includes('GITHUB_SECRET'), 'wall must gate on GITHUB_SECRET presence');
  assert.ok(
    /signInConfigured\s*=\s*Boolean\(/.test(SRC),
    'wall activation must be an explicit Boolean() sentinel',
  );
});

test('CP wall sign-in redirect stays mount-aware (derive from NEXTAUTH_URL)', () => {
  assert.ok(SRC.includes('NEXTAUTH_URL'), 'sign-in URL must derive from NEXTAUTH_URL');
  assert.ok(SRC.includes('/login'), 'sign-in path must be the mount-prefixed /login');
  assert.ok(SRC.includes('withAuth'), 'the wall must remain next-auth withAuth-based');
});
