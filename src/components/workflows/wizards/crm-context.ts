/**
 * Shared CRM prefill resolver for the guided workflow wizards.
 *
 * Why: each wizard page carried an identical copy of the lead/deal
 * lookup block (three copies of ~35 lines). The wizards differ only in
 * which contact field they prefill (buyerName vs mortgagorName vs
 * sellerName), so the lookup is centralized here and the wizard passes
 * its payload key. Server-side only — imports prisma.
 */

import prisma from '@/lib/prisma';
import { getCrmRecord, type CrmRecordInput } from '@/lib/crm-records';

export type WizardCrmContext = CrmRecordInput | null;

export type WizardConnection = {
  crmContext: WizardCrmContext;
  /** `lead:<id>` / `deal:<id>` / `record:<id>` when a record is connected, else ''. */
  connectionId: string;
  leadId: string | null;
  dealId: string | null;
  sessionId: string | null;
};

export type WizardSearchParams = Record<string, string | string[] | undefined> | undefined;

export async function resolveWizardConnection(
  access: { workspaceId: string; workspaceSlug: string },
  searchParams: WizardSearchParams,
  payloadKey: string,
): Promise<WizardConnection> {
  const leadId = typeof searchParams?.leadId === 'string' ? searchParams.leadId : null;
  const dealId = typeof searchParams?.dealId === 'string' ? searchParams.dealId : null;
  const sessionId = typeof searchParams?.sessionId === 'string' ? searchParams.sessionId : null;
  const recordId = typeof searchParams?.recordId === 'string' ? searchParams.recordId : null;

  let crmContext: WizardCrmContext = null;
  let connectionId = '';

  if (recordId) {
    // File-store record deep links (the /api/crm-records card hrefs) prefill
    // straight from the stored record payload — previously these arrived as
    // ?recordId= on a legacy route and were silently dropped.
    const record = await getCrmRecord(recordId, { workspaceSlug: access.workspaceSlug });
    if (record) {
      crmContext = record;
      connectionId = `record:${recordId}`;
    }
  } else if (leadId) {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId, workspaceId: access.workspaceId },
      include: { contact: true },
    });
    if (lead) {
      const name = `${lead.contact.firstName} ${lead.contact.lastName || ''}`.trim();
      crmContext = {
        displayName: name,
        status: lead.status,
        sourceSystem: lead.source,
        payload: { [payloadKey]: name },
      };
      connectionId = `lead:${leadId}`;
    }
  } else if (dealId) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId, workspaceId: access.workspaceId },
      include: { contact: true },
    });
    if (deal) {
      const name = `${deal.contact.firstName} ${deal.contact.lastName || ''}`.trim();
      crmContext = {
        displayName: deal.title,
        status: deal.stage,
        sourceSystem: 'CRM Deal',
        payload: { [payloadKey]: name },
      };
      connectionId = `deal:${dealId}`;
    }
  }

  return { crmContext, connectionId, leadId, dealId, sessionId };
}
