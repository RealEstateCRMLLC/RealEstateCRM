/**
 * seed-demo.mjs — seed a realistic-looking demo cohort of leads (DEMO_KIT.md).
 *
 * Why: demos die on empty dashboards ("cognitive overload" cuts both ways —
 * nothing to look at loses the room just as fast as too much). This seeds a
 * busy, believable pipeline so the 5-minute walk has real rows to move
 * through.
 *
 * Honesty constraints (verified 2026-12-02):
 * - The only write API is POST /api/leads (workspaces/deals/tasks are server
 *   actions and not scriptable), so this seeds LEADS ONLY. Deals/tasks get
 *   created live during the demo — which is better theatre anyway.
 * - Seeded rows land in the CALLER'S workspace. Run this only in a demo
 *   context: every row is labeled `source=DEMO_KIT_SEED` and uses RFC 2606
 *   reserved domains (example.com) + the 555-01xx reserved phone range, so
 *   nothing is routable and everything is filterable/cleanable.
 *
 * Usage:
 *   node deploy/seed-demo.mjs            # dry run: prints what would be created
 *   node deploy/seed-demo.mjs --apply    # actually create (break-glass auth)
 *   node deploy/seed-demo.mjs --apply --count 20
 *
 * Break-glass auth: %TEMP%/prod-admin-email.txt + prod-admin-pw.txt (same as
 * smoke-auth.mjs). Values are never printed.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.env.PROD_BASE_URL || 'https://excellegacyrealtygroup.site';
const APPLY = process.argv.includes('--apply');
const countIdx = process.argv.indexOf('--count');
const COUNT = countIdx > 0 ? parseInt(process.argv[countIdx + 1], 10) || 12 : 12;

// Believable personas for a metro brokerage pipeline. Emails/domains/phones
// are reserved-for-examples (RFC 2606 / 555-01xx) — realistic, never routable.
const FIRST = [
  'Marcus',
  'Alicia',
  'Devon',
  'Priya',
  'Tom',
  'Renata',
  'Jamal',
  'Kara',
  'Ellis',
  'Nina',
  'Hugo',
  'Sofia',
];
const LAST = [
  'Whitfield',
  'Reyes',
  'Okafor',
  'Sharma',
  'Brennan',
  'Costa',
  'Ahmed',
  'Lindqvist',
  'Maddox',
  'Petrov',
  'Salas',
  'Kim',
];
const SOURCES = [
  'Zillow',
  'Realtor.com',
  'Open House',
  'Referral',
  'Facebook',
  'Website Form',
  'Sign Call',
  'Past Client',
];
const NOTES = [
  'Pre-approved, looking 30-45 days',
  'Wants school district info first',
  'Selling current home — contingent',
  'Investor: cash, 2-4 units',
  'Relocating for work — timeline firm',
  'First-time buyer, needs hand-holding',
  'Downsizing — condo preferred',
  'Land inquiry — wants utilities/septic status',
];

function buildLead(i) {
  const first = FIRST[i % FIRST.length];
  const last = LAST[(i * 5 + 3) % LAST.length];
  return {
    firstName: first,
    lastName: last,
    email: `${first}.${last}@example.com`.toLowerCase(),
    phone: `555-01${String(10 + (i % 89)).padStart(2, '0')}`,
    source: 'DEMO_KIT_SEED',
    notes: SOURCES[i % SOURCES.length] + ' — ' + NOTES[i % NOTES.length],
  };
}

async function main() {
  console.log(`DEMO SEED ${APPLY ? 'APPLY' : 'DRY RUN'} — ${COUNT} leads -> ${BASE}`);
  if (!APPLY) {
    for (let i = 0; i < COUNT; i++) {
      const l = buildLead(i);
      console.log(
        `  would create: ${l.firstName} ${l.lastName} <${l.email}> (${l.source}) — ${l.notes}`,
      );
    }
    console.log('No changes made. Re-run with --apply to seed.');
    return;
  }

  const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
  const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();

  // Sign in (same dance as smoke-auth.mjs / tenant-zero-dry-run.mjs)
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  const csrf = (await csrfRes.json()).csrfToken;
  const cookie = csrfRes.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
    body: new URLSearchParams({ email, password: pw, csrfToken: csrf, json: 'true' }),
    redirect: 'manual',
  });
  const authCookie = [cookie, ...loginRes.headers.getSetCookie().map((c) => c.split(';')[0])].join(
    '; ',
  );
  const session = await (
    await fetch(`${BASE}/api/auth/session`, { headers: { cookie: authCookie } })
  ).json();
  if (!session?.user) throw new Error('sign-in produced no session');

  let created = 0;
  for (let i = 0; i < COUNT; i++) {
    const lead = buildLead(i);
    const res = await fetch(`${BASE}/api/leads`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: authCookie },
      body: JSON.stringify(lead),
    });
    if (res.status === 201 || res.status === 200) {
      created++;
      console.log(`  ✓ ${lead.firstName} ${lead.lastName}`);
    } else {
      console.log(
        `  ✗ ${lead.firstName} ${lead.lastName}: HTTP ${res.status} ${await res.text()}`.slice(
          0,
          160,
        ),
      );
    }
  }
  console.log(
    `SEEDED: ${created}/${COUNT} leads (label: source=DEMO_KIT_SEED — filter to review/clean)`,
  );
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});
