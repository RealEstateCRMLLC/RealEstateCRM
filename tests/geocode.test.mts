/*************************************************
 * Geocoder (src/lib/geocode.ts, Nominatim)
 *
 * Best-effort by design: failures must return null, never throw,
 * so lead creation is never blocked. Fetch is stubbed — no
 * network in tests.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geocodeAddress } from '../src/lib/geocode.ts';

const realFetch = globalThis.fetch;
function stubFetch(impl: typeof fetch) {
  globalThis.fetch = impl;
}
function restoreFetch() {
  globalThis.fetch = realFetch;
}

test('empty address returns null without calling out', async () => {
  let called = false;
  stubFetch((async () => { called = true; throw new Error('must not be called'); }) as typeof fetch);
  try {
    assert.equal(await geocodeAddress('   '), null);
    assert.equal(called, false);
  } finally { restoreFetch(); }
});

test('maps the first Nominatim hit to numeric coordinates', async () => {
  stubFetch((async () => new Response(JSON.stringify([{ lat: '42.58', lon: '-83.03' }]), { status: 200 })) as typeof fetch);
  try {
    const geo = await geocodeAddress('123 Elm St, Sterling Heights, MI');
    assert.deepEqual(geo, { latitude: 42.58, longitude: -83.03 });
  } finally { restoreFetch(); }
});

test('HTTP errors, empty results, and network failures all return null', async () => {
  stubFetch((async () => new Response('nope', { status: 503 })) as typeof fetch);
  try {
    assert.equal(await geocodeAddress('x'), null);
  } finally { restoreFetch(); }

  stubFetch((async () => new Response('[]', { status: 200 })) as typeof fetch);
  try {
    assert.equal(await geocodeAddress('x'), null);
  } finally { restoreFetch(); }

  stubFetch((async () => { throw new Error('network down'); }) as typeof fetch);
  try {
    assert.equal(await geocodeAddress('x'), null);
  } finally { restoreFetch(); }
});
