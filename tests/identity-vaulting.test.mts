import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/identity-vaulting suite (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). Guards the API-key vault: keys are AES-256-GCM
// encrypted at rest, production fails closed without a real secret, key
// material never leaves the server, and writes are role-gated (authz fix
// 2026-12-02: the vault is instance-global — any signed-in agent could
// overwrite/wipe the MLS/AI/messaging keys before the fix).

const encSrc = readFileSync(new URL('../src/lib/encryption.ts', import.meta.url), 'utf8');
const vaultSrc = readFileSync(new URL('../src/app/api/vault/route.ts', import.meta.url), 'utf8');

test('vault crypto is AES-256-GCM with full salt/IV/auth-tag wrapping', () => {
  assert.ok(/aes-256-gcm/.test(encSrc), 'must use AES-256-GCM');
  assert.ok(/getAuthTag/.test(encSrc), 'ciphertext must carry an auth tag');
  assert.ok(
    /SALT_LENGTH[\s\S]*IV_LENGTH[\s\S]*TAG_LENGTH/.test(encSrc),
    'salt, IV, and tag must all be part of the envelope',
  );
});

test('production fails closed without a real ENCRYPTION_SECRET', () => {
  assert.ok(
    /NODE_ENV\s*===\s*'production'[\s\S]{0,200}throw/.test(encSrc),
    'encrypting under the shipped fallback key in production must throw',
  );
  assert.ok(
    /assertProductionSecret\(\)/.test(encSrc),
    'the guard must actually be invoked by the crypto entry points',
  );
});

test('vault writes are role-gated (manage:workspace) and reads return no key material', () => {
  assert.ok(/hasPermission/.test(vaultSrc), 'vault must use the permissions module');
  assert.ok(
    /requireKeyManager/.test(vaultSrc) && /'manage:workspace'/.test(vaultSrc),
    'POST/DELETE must require the manage:workspace permission',
  );
  // GET responses must never include the stored key value.
  const getBlock = vaultSrc.slice(vaultSrc.indexOf('export async function GET'), vaultSrc.indexOf('export async function POST'));
  assert.ok(!/key:\s*true/.test(getBlock), 'GET must not select raw key material');
  assert.ok(/exists/.test(getBlock), 'GET returns existence/metadata only');
});

test('keys are encrypted before persisting (never stored raw)', () => {
  const postBlock = vaultSrc.slice(vaultSrc.indexOf('export async function POST'));
  assert.ok(
    /encrypt\(\s*key\s*\)/.test(postBlock) && /upsert\(\{[\s\S]*key:\s*encryptedKey/.test(postBlock),
    'POST must encrypt the key before the database write',
  );
});
