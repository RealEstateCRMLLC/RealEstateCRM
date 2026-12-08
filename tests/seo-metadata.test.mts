import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// v0.67.108 SEO metadata pins. Live-measured 2026-12-08: every public surface the
// sitemap registry exposes (seat pages, tenant root, blog index, blog post) returned
// ZERO canonical and ZERO og:url tags. Self-referential canonicals are now built on
// all four, sourced from the shared SITE_URL helper — this pin locks that in.
//
// PRETTIER-RESILIENT (the v0.67.99 lesson): squash whitespace + `{' '}` markers so the
// pin tests intent, not line breaks.
const squash = (s: string) => s.replace(/\{'\s'\}/g, '').replace(/\s+/g, '');
const read = (rel: string) =>
  readFileSync(path.join(import.meta.dirname, '..', rel), 'utf8');

test('shared SITE_URL helper exists and defaults to the live origin (v0.67.108)', () => {
  const helper = read('src/lib/site-url.ts');
  assert.ok(helper.includes('NEXT_PUBLIC_APP_URL'), 'helper must honour the deploy env override');
  assert.ok(
    helper.includes('https://excellegacyrealtygroup.site'),
    'helper must carry the live-origin fallback',
  );
});

test('all four public surfaces build self-referential canonicals from SITE_URL', () => {
  const surfaces: Array<[string, string]> = [
    ['src/app/(portal)/site/[slug]/page.tsx', 'seat pages + landing pages'],
    ['src/app/(websites)/[domain]/page.tsx', 'tenant root'],
    ['src/app/(websites)/[domain]/blog/page.tsx', 'tenant blog index'],
    ['src/app/(websites)/[domain]/blog/[slug]/page.tsx', 'tenant blog post'],
  ];
  for (const [rel, label] of surfaces) {
    const src = squash(read(rel));
    assert.ok(src.includes('alternates:{canonical:'), `${label} must set a canonical`);
    assert.ok(src.includes('SITE_URL'), `${label} must derive the URL from SITE_URL`);
    assert.ok(src.includes('openGraph:'), `${label} must set openGraph metadata`);
  }
});
