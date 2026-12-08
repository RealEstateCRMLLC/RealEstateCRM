/*************************************************
 * POST /api/leads must accept array tags and survive geocode outages (v0.67.55)
 *
 * Found live by scripts/cloud-fn-smoke.mjs during the E2E cloud-function pass:
 * the schema's `tags` column is a comma-separated String, but clients naturally
 * send an array. The route passed it straight to Prisma, which threw inside the
 * try and surfaced as an opaque 500 "Failed to create lead". Two related
 * fragilities shipped in the same handler: geocodeAddress() was awaited
 * uncaught (a Nominatim outage would fail every lead creation), and non-string
 * free-text fields Prisma-cast-500'd instead of 400'ing.
 *
 * This suite pins the hardening contract at the source level (same
 * source-inspection style as tests/approvals-patch-guard.test.mts).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const route = readFileSync(join(root, 'src/app/api/leads/route.ts'), 'utf8');
const post = route.slice(route.indexOf('export async function POST'));

test('array tags are coerced to the comma-separated column, never passed raw', () => {
  // The coercion must handle the natural client shape (array of strings).
  assert.match(post, /Array\.isArray\(tags\)/, 'array shape must be accepted');
  assert.match(
    post,
    /tags\.map\(\(t\) => String\(t\)\)\.join\(','\)/,
    'array must join into the String column',
  );
  // The old bug: a raw `tags` variable flowed into prisma.lead.create data.
  assert.doesNotMatch(post, /tags: tags \|\| null/, 'raw tags passthrough must stay gone');
  // Non-string, non-array tags must be a clear 400, not a Prisma 500.
  assert.match(post, /tags must be a string or array of strings/);
});

test('geocode enrichment cannot fail lead creation', () => {
  // geocodeAddress must be wrapped in its own try/catch with a null fallback.
  assert.match(post, /catch \{\s*coords = null;/, 'geocode failures must fall back to null coords');
  assert.doesNotMatch(
    post,
    /const coords = address \? await geocodeAddress\(address\) : null/,
    'uncaught geocode await must stay gone',
  );
});

test('non-string free-text fields reject with 400 before Prisma', () => {
  assert.match(post, /typeof v !== 'string'/, 'field type guard must exist');
  assert.match(post, /must be a string/, 'clear 400 message expected');
  assert.match(post, /typeof firstName !== 'string'/, 'firstName type guard too');
});
