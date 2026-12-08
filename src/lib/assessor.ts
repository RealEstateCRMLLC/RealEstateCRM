// ─── County Property / Assessor Lookup ─────────────────────────────────────
//
// Foreclosure notices give you an owner name + the *mortgaged* property
// address. The county assessor/treasurer rolls give you the **mailing
// address** (where the owner actually receives mail — frequently different
// from the foreclosed property). That is the genuine public-record source for
// skip-tracing a homeowner.
//
// This module is built to be county-configurable and honest: it constructs
// deep links for operator review and attempts a best-effort fetch, reporting
// `blocked`/`unparsed` rather than inventing ownership data.
//
// Macomb County, MI publishes property records through BS&A Online. Override
// the base + jurisdiction via env if you work a different county:
//   ASSESSOR_BASE_URL   (e.g. https://bsaonline.com)
//   ASSESSOR_UID        (BS&A jurisdiction id)
//   ASSESSOR_COUNTY     (label only, e.g. "Macomb County, MI")
// ───────────────────────────────────────────────────────────────────────────

const ASSESSOR_BASE = process.env.ASSESSOR_BASE_URL || 'https://bsaonline.com';
const ASSESSOR_UID = process.env.ASSESSOR_UID || '';
const ASSESSOR_COUNTY = process.env.ASSESSOR_COUNTY || 'Macomb County, MI';

export type AssessorSearchInput = {
  address?: string;
  city?: string;
  state?: string;
  ownerName?: string;
  parcelId?: string;
};

export type AssessorResult = {
  found: boolean;
  blocked: boolean;
  provider: string;
  county: string;
  searchUrl: string;
  note: string;
  ownerName?: string;
  mailingAddress?: string;
  raw?: unknown;
};

/**
 * Build a deep link into the county property-search UI.
 */
export function buildAssessorSearchUrl(input: AssessorSearchInput): string {
  const query = [
    input.address,
    input.city,
    input.state,
    input.ownerName,
    input.parcelId ? `Parcel ${input.parcelId}` : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  if (ASSESSOR_UID) {
    const params = new URLSearchParams({ SearchText: query, uid: ASSESSOR_UID });
    return `${ASSESSOR_BASE}/SiteSearch/SiteSearchResults?${params.toString()}`;
  }

  return `${ASSESSOR_BASE}/SiteSearch/SiteSearchResults?${new URLSearchParams({ SearchText: query }).toString()}`;
}

function detectBlock(html: string): boolean {
  const h = html.toLowerCase();
  return (
    h.includes('checking your browser') ||
    h.includes('managed challenge') ||
    h.includes('enable javascript') ||
    h.includes('cf_chl_opt') ||
    h.includes('captcha') ||
    h.includes('access denied')
  );
}

/**
 * Best-effort property lookup. Many county portals front their records with
 * bot protection, so this reports honestly and always returns a deep link the
 * operator can open themselves.
 */
export async function lookupProperty(input: AssessorSearchInput): Promise<AssessorResult> {
  const searchUrl = buildAssessorSearchUrl(input);

  try {
    const res = await fetch(searchUrl, {
      headers: {
        Accept: 'text/html',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(15000),
    });

    const html = await res.text();

    if (res.status === 403 || detectBlock(html)) {
      return {
        found: false,
        blocked: true,
        provider: 'county-assessor',
        county: ASSESSOR_COUNTY,
        searchUrl,
        note: `${ASSESSOR_COUNTY} property search is bot-protected. Open the deep link manually to view owner + mailing address.`,
      };
    }

    return {
      found: false,
      blocked: false,
      provider: 'county-assessor',
      county: ASSESSOR_COUNTY,
      searchUrl,
      note: 'Records returned but could not be parsed automatically. Use the deep link for manual review.',
      raw: html.slice(0, 400),
    };
  } catch (err: any) {
    return {
      found: false,
      blocked: false,
      provider: 'county-assessor',
      county: ASSESSOR_COUNTY,
      searchUrl,
      note: `Lookup failed: ${err?.message || 'network error'}`,
    };
  }
}
