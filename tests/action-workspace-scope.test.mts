/*************************************************
 * Server actions must scope by the caller's workspace
 *
 * Actions are callable endpoints too. The dominant pattern in
 * src/lib/actions is verify-then-mutate (scoped findFirst, then
 * update/delete by id). These pins cover the three places that
 * broke the pattern: deal timeline actions attaching activities
 * to foreign deals, search-alert delete by bare id, and the
 * MyPlusLeads credentials save trusting a client workspaceId.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

test('deal timeline actions verify deal ownership before writing', () => {
  const src = read('src/lib/actions/deal-actions.ts');
  for (const fn of ['addDealDocumentRequestAction', 'addDealMessageAction']) {
    const start = src.indexOf(`export async function ${fn}`);
    assert.ok(start >= 0, `${fn} missing`);
    const body = src.slice(start, start + 900);
    assert.match(body, /deal\.findFirst\(\{\s*where: \{ id: dealId, workspaceId: access\.workspaceId \}/,
      `${fn} must verify the deal belongs to the caller workspace`);
  }
});

test('search-alert delete scopes through the parent lead', () => {
  const src = read('src/lib/actions/alert.ts');
  assert.match(src, /searchAlert\.findFirst\(\{\s*where: \{ id: alertId, lead: \{ workspaceId: access\.workspaceId \} \}/);
});

test('MyPlusLeads credentials save ignores the client-supplied workspaceId', () => {
  const src = read('src/lib/actions/integrations.ts');
  assert.match(src, /requireWorkspaceAccess\(session\)/);
  assert.match(src, /workspaceId: access\.workspaceId/);
});
