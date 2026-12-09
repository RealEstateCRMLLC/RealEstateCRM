/*************************************************
 * /api/docs/openapi - curated OpenAPI starter (v0.1)
 *
 * WHY: this pins the properties that keep the API reference HONEST and useful:
 *   1. it is a valid OpenAPI 3.0 document (so tooling can consume it),
 *   2. its version matches the single VERSION.md source of truth,
 *   3. every documented path corresponds to a route file that ACTUALLY exists -
 *      this is the anti-fabrication guard. The repo has been burned by invented
 *      API docs before (see VERIFIED_BASELINE.md), so the test resolves each
 *      documented path to a real route.ts under src/app/api on disk and fails if
 *      one is missing,
 *   4. it stays PUBLIC and no-store (a cached spec would describe a stale API).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildOpenApiSpec } from '../src/lib/openapi.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('returns a valid OpenAPI 3.0 document', () => {
  const spec = buildOpenApiSpec() as Record<string, any>;
  assert.equal(spec.openapi, '3.0.3');
  assert.ok(spec.info?.title, 'info.title required');
  assert.ok(spec.paths && typeof spec.paths === 'object', 'paths object required');
  assert.ok(Array.isArray(spec.tags) && spec.tags.length > 0, 'tags required');
});

test('documented version matches VERSION.md (single source of truth)', () => {
  const spec = buildOpenApiSpec() as Record<string, any>;
  const version = readFileSync(join(root, 'VERSION.md'), 'utf8').trim();
  assert.equal(
    spec.info.version,
    version,
    `spec version ${spec.info.version} diverged from VERSION.md ${version}`,
  );
});

test('every documented path maps to a REAL route.ts on disk (anti-fabrication)', () => {
  const spec = buildOpenApiSpec() as Record<string, any>;
  const paths = Object.keys(spec.paths);
  assert.ok(paths.length > 0, 'must document at least one path');
  for (const p of paths) {
    // '/api/version' -> 'src/app/api/version/route.ts'; '/api/billing/checkout' -> that group dir.
    // OpenAPI uses '{param}' while Next.js dynamic segments use '[param]' — map so
    // '/api/esign/sign/{token}' resolves to the real 'sign/[token]/route.ts'.
    const rel = p.replace(/^\/api\//, 'src/app/api/').replace(/\{([^}]+)\}/g, '[$1]');
    const routeFile = join(root, rel, 'route.ts');
    assert.ok(
      existsSync(routeFile),
      `documented path ${p} has no route file at ${routeFile} - remove it from the spec or create the route (do not document phantom endpoints)`,
    );
  }
});

test('spec stays public and no-store', () => {
  const src = readFileSync(join(root, 'src/app/api/docs/openapi/route.ts'), 'utf8');
  assert.doesNotMatch(
    src,
    /requireWorkspaceAccess|getServerSession/,
    'openapi endpoint must stay public-by-design',
  );
  assert.match(src, /no-store/, 'openapi response must not be cacheable');
  assert.match(src, /buildOpenApiSpec/, 'route must serve the shared spec builder');
});
