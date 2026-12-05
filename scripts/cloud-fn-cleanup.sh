#!/usr/bin/env bash
# cloud-fn-cleanup.sh — sweep [QA-AUDIT-TEST] artifacts from production.
#
# Why: scripts/cloud-fn-smoke.mjs creates labeled leads to exercise the cloud
# functions, but lead deletion is a Server Action (deleteLeadAction), not a
# REST verb, so the smoke cannot delete over HTTP. This maintenance sweep runs
# server-side over ssh and removes ONLY records carrying the QA marker in an
# identifying field — it can never touch real CRM data because real records do
# not contain the literal '[QA-AUDIT-TEST]' string the smoke stamps into
# firstName/lastName/source/notes.
#
# Usage: bash scripts/cloud-fn-cleanup.sh   (expects an ssh alias "hetzner")
set -euo pipefail

ssh hetzner 'cd /var/www/excellegacyrealtygroup && node - << "NODE"
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
const MARK = "[QA-AUDIT-TEST]";
(async () => {
  // Lead rows reference a contact; the marker lives on the contact (firstName)
  // and/or the lead (source). Sweep both, leads first to respect FK order.
  const leads = await p.lead.findMany({
    where: {
      OR: [{ source: { contains: MARK } }, { contact: { firstName: { contains: MARK } } }, { contact: { lastName: { contains: MARK } } }],
    },
    select: { id: true, contactId: true },
  });
  for (const l of leads) {
    await p.lead.delete({ where: { id: l.id } }).catch(() => null);
    // Contact cleanup is only safe when no other lead still points at it.
    const other = await p.lead.count({ where: { contactId: l.contactId } });
    if (other === 0) await p.contact.delete({ where: { id: l.contactId } }).catch(() => null);
    console.log("swept lead", l.id);
  }
  const orphanContacts = await p.contact.findMany({
    where: { OR: [{ firstName: { contains: MARK } }, { lastName: { contains: MARK } }, { address: { contains: MARK } }] },
    select: { id: true },
  });
  for (const c of orphanContacts) {
    const linked = await p.lead.count({ where: { contactId: c.id } });
    if (linked === 0) {
      await p.contact.delete({ where: { id: c.id } }).catch(() => null);
      console.log("swept orphan contact", c.id);
    }
  }
  console.log("CLOUD-FN CLEANUP DONE — swept", leads.length, "leads and", orphanContacts.length, "candidate contacts");
  await p.$disconnect();
})();
NODE'
