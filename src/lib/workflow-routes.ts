/**
 * Canonical workflow wizard routes.
 *
 * Why: the four guided wizards used to live as standalone pages at
 * /workflows/<slug> (outside the dashboard shell) with thin redirect
 * stubs under /dashboard/workflows/<slug>. That split fragmented the
 * experience — wizards rendered without sidebar/header chrome and the
 * same feature existed at two depths. All four wizards are now TABS of
 * the single consolidated /dashboard/workflows page (?tab=<slug>), and
 * every legacy path redirects there, preserving CRM prefill query
 * params (leadId/dealId/sessionId/listingId) so deep links from lead,
 * deal, and listing records keep working.
 */

export const WORKFLOW_SLUGS = [
  'foreclosure-intake',
  'offer-draft',
  'listing-entry',
  'marketing-media',
] as const;

export type WorkflowSlug = (typeof WORKFLOW_SLUGS)[number];

export const WORKFLOW_TAB_LABELS: Record<WorkflowSlug, string> = {
  'foreclosure-intake': 'Foreclosure Intake',
  'offer-draft': 'Offer Draft',
  'listing-entry': 'Listing Entry',
  'marketing-media': 'Media Studio',
};

/** Query params that carry CRM record context between the dashboard and a wizard. */
const PRESERVED_PARAMS = ['leadId', 'dealId', 'sessionId', 'recordId', 'listingId'] as const;

export function isWorkflowSlug(value: string | string[] | undefined): value is WorkflowSlug {
  return typeof value === 'string' && (WORKFLOW_SLUGS as readonly string[]).includes(value);
}

/**
 * Build the canonical tab href for a wizard, forwarding only the
 * context params that wizards actually consume. Anything else in the
 * source query (e.g. stale ?new=1 flags) is dropped deliberately so tab
 * URLs stay shareable and cache-friendly.
 */
export function workflowTabHref(
  slug: WorkflowSlug,
  searchParams?: Record<string, string | string[] | undefined>,
): string {
  const params = new URLSearchParams({ tab: slug });
  if (searchParams) {
    for (const key of PRESERVED_PARAMS) {
      const value = searchParams[key];
      if (typeof value === 'string' && value) params.set(key, value);
    }
  }
  return `/dashboard/workflows?${params.toString()}`;
}
