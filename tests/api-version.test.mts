/*************************************************
 * /api/version — public version-truth endpoint (v0.67.143)
 *
 * WHY: the 2026-12-08 status sweep found there was no way to verify live-vs-
 * local version without reading the deploy log (probing /api/version 404'd).
 * These tests pin the three properties the endpoint exists for:
 *   1. version truth — VERSION.md and package.json must agree (the same
 *      invariant bump-version.mjs maintains; a drift here is a release bug),
 *   2. it stays PUBLIC (gating it would defeat the deploy-verification job),
 *   3. it leaks nothing beyond the version string.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('VERSION.md and package.json agree (version-truth invariant)', () => {
  const version = readFileSync(join(root, 'VERSION.md'), 'utf8').trim();
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, version, `VERSION.md (${version}) and package.json (${pkg.version}) diverged — bump-version.mjs should keep these in lockstep`);
});

test('/api/version stays public and returns only the version string', () => {
  const src = readFileSync(join(root, 'src/app/api/version/route.ts'), 'utf8');
  // Must NOT be gated — deploy verification calls this anonymously on purpose.
  assert.doesNotMatch(src, /requireWorkspaceAccess|getServerSession/, 'version endpoint must stay public-by-design');
  // Live truth requires no caching anywhere in the chain.
  assert.match(src, /no-store/, 'version response must not be cacheable');
  // Nothing beyond the version: no env reads, no paths, no SHA.
  assert.doesNotMatch(src, /process\.env/, 'version endpoint must not read env');
  assert.match(src, /getProjectVersion/, 'version must come from the single VERSION.md reader');
});
