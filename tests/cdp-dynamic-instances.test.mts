import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Relative import WITH .ts extension — node --test resolves neither the @/
// alias nor extensionless specifiers (established constraint, see
// hydration-determinism tests for the same pattern).
import { listAgentSeatSlugs } from '../src/lib/agent-seats.ts';

// Drift-proofing for the CDP audit's dynamic-route instance manifest
// (scripts/cdp-dynamic-instances.json). The audit script used to hardcode the
// seat slugs with a "must stay in sync with src/lib/agent-seats.ts" comment —
// a promise, not a guarantee. These pins turn that promise into a failure.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  readFileSync(path.join(ROOT, 'scripts', 'cdp-dynamic-instances.json'), 'utf8'),
);

test('manifest /site/* instances exactly equal listAgentSeatSlugs()', () => {
  assert.deepEqual(
    [...manifest.instances['/site/*']].sort(),
    [...listAgentSeatSlugs()].sort(),
    'scripts/cdp-dynamic-instances.json drifted from src/lib/agent-seats.ts — sync them',
  );
});

test('manifest shape: only known patterns, path-form instances, root wildcard stays empty', () => {
  assert.deepEqual(
    Object.keys(manifest.instances).sort(),
    ['/*', '/site/*'],
    'unexpected pattern key in the manifest — audit wiring only handles these two',
  );
  for (const [pattern, list] of Object.entries(manifest.instances)) {
    assert.ok(Array.isArray(list), `${pattern} instances must be an array`);
    for (const inst of list) {
      assert.match(inst, /^[a-z0-9][a-z0-9-]*$/, `${pattern}: instance "${inst}" must be a bare slug (no slashes)`);
    }
  }
  // The root wildcard's instances are hostnames (Host-header routed customer
  // domains), not paths — a non-empty list here would silently sweep bogus
  // URLs like https://site/some-customer-domain.
  assert.deepEqual(manifest.instances['/*'], [], '/* must stay empty — hostname-scoped family');
});
