import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Mount-integrity ratchet for the v0.67.95 /legacyleads fix: the mount returned 200
// for 34 days while every /_next asset 404'd to the MAIN app (unstyled, non-hydrated
// shell) because the frontend lacked basePath and nginx stripped the prefix. The
// status-only mount checks could not see that class — these pins can.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8');

// Every Next sub-app mounted under a path prefix must declare that prefix as
// basePath, or it emits root-absolute asset/link URLs that the main app 404s.
const MOUNTED_APPS: Array<[string, string]> = [
  ['apps/foreclosureworkflow/next.config.ts', '/foreclosure'],
  ['apps/leadg/next.config.js', '/leadg'],
  ['apps/leadcaller/next.config.ts', '/leadcaller'],
  ['apps/aicrm/next.config.ts', '/aicrm'],
  ['apps/legacyleads/frontend/next.config.mjs', '/legacyleads'],
];

test('every mounted Next sub-app declares its nginx mount path as basePath', () => {
  for (const [cfg, mount] of MOUNTED_APPS) {
    assert.ok(existsSync(path.join(ROOT, cfg)), `${cfg} must exist`);
    const src = read(cfg);
    const m = src.match(/basePath:\s*['"]([^'"]+)['"]/);
    assert.ok(m, `${cfg} must set basePath (mount ${mount} breaks without it)`);
    assert.equal(m![1], mount, `${cfg} basePath must equal its nginx mount path`);
  }
});

test('nginx sub-service script passes /legacyleads full-path (no prefix strip)', () => {
  const src = read('deploy/add-all-subservices-nginx.sh');
  assert.ok(
    /location \/legacyleads \{[\s\S]{0,80}proxy_pass http:\/\/127\.0\.0\.1:3215;/.test(src),
    '/legacyleads block must be full-path (location + proxy_pass without trailing slash)',
  );
  assert.ok(
    !/proxy_pass http:\/\/127\.0\.0\.1:3215\//.test(src),
    'stripped proxy_pass form must not return (it un-prefixes basePath URLs)',
  );
});

test('nginx CP blocks use bare-prefix locations (trailing slash = redirect loop)', () => {
  // v0.67.96: `location /contentplanner/` makes nginx 301-add-slash, Next 308s
  // the slash back off — an infinite loop at the bare root. Both nginx scripts
  // must stay on the bare-prefix + full-path form (verified live: 200 one-hop).
  for (const f of ['deploy/add-all-subservices-nginx.sh', 'deploy/add-contentplanner-nginx.sh']) {
    const src = read(f);
    assert.ok(
      /location \/contentplanner \{/.test(src),
      `${f}: CP location must be the bare-prefix form`,
    );
    assert.ok(
      !/location \/contentplanner\//.test(src) || f.includes('add-contentplanner'),
      `${f}: trailing-slash CP location must not return (301/308 redirect loop)`,
    );
  }
});

test('tenant-zero dry run keeps the mount-asset probe (the class that hid the bug)', () => {
  const src = read('deploy/tenant-zero-dry-run.mjs');
  assert.ok(src.includes('Mount assets'), 'asset-integrity checks must exist');
  assert.ok(src.includes("'/legacyleads'"), 'legacyleads mount must be smoke-checked');
});

test('legacyleads NEXTAUTH_URL matches the basePath mount', () => {
  const src = read('deploy/deploy-legacyleads.sh');
  assert.ok(
    src.includes('NEXTAUTH_URL="https://excellegacyrealtygroup.site/legacyleads"'),
    'auth redirects depend on NEXTAUTH_URL matching the mounted path',
  );
});
