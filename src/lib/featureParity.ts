/**
 * Feature Parity / Competitive-Mode system (v0.1) — the "flip a switch" model.
 *
 * WHY this exists (owner directive, 2026-01): the customer-facing product should
 * DEFAULT to competitive parity — it shows exactly the layout + capabilities a
 * competing real-estate CRM shows — while every capability we have that is UNIQUE
 * or BETTER than the competition is retained but HIDDEN by default. Flip a switch
 * and the enhanced tier appears, making it obvious "we do what they do, and when we
 * want we do much more." This also gives a clean way to organize interface
 * evolution: the same element can be tried in multiple variants, and the baseline
 * set is what we hold visual + functional parity against.
 *
 * SCOPE, honest and explicit: this module is the tier CLASSIFIER + the mode SWITCH
 * + the visibility resolver. It is competitor-agnostic by design. The per-element
 * "meaning / purpose / appearance of competitor X" mapping is a separate, larger
 * cataloging effort (see ROADMAP / TODO: "Competitive Parity Catalog") that needs
 * the specific competitor products named before we can claim visual identity with a
 * named product. Do not read the tier labels below as verified side-by-side parity
 * with a specific competitor — they are a principled baseline split derived from
 * real-estate-CRM norms (the features every major CRM exposes vs. our additions),
 * and each `enhanced` entry names WHY it is considered beyond the common baseline.
 *
 * Default is `parity` (safe): nothing is hidden that a competitor also has; our
 * extras are hidden until the switch is flipped. The switch is env-driven and
 * disarmed-by-default in exactly the spirit of `isBillingCheckoutArmed`.
 */

/** Which competitive tier a UI feature belongs to. */
export type FeatureTier = 'baseline' | 'enhanced';

/** How the product presents: parity with competitors, or all features revealed. */
export type UiFeatureMode = 'parity' | 'enhanced';

export interface FeatureDefinition {
  /** Stable id — the nav href (or tabbed sub-view) it controls. */
  id: string;
  label: string;
  tier: FeatureTier;
  /**
   * For `baseline`: the capability class competitors share (not a claim of pixel
   * identity with a named product). For `enhanced`: why it exceeds the common
   * real-estate-CRM baseline and is therefore hidden by default.
   */
  rationale: string;
}

/**
 * The real feature surface (ids match SidebarNav hrefs). Tiered as:
 *  - baseline  = the standard real-estate-CRM feature set (command center, leads,
 *                tasks, deals, contracts, inbox, drip campaigns, listings, map,
 *                reporting, social, imports, audit, data-quality) — shown by default.
 *  - enhanced  = our additions / superior capabilities — hidden by default, revealed
 *                by the switch. Each names why it goes beyond the common baseline.
 */
export const FEATURE_REGISTRY: FeatureDefinition[] = [
  // ---- baseline: competitor parity (visible in `parity` mode) ----
  {
    id: '/dashboard',
    label: 'Command Center',
    tier: 'baseline',
    rationale: 'Standard dashboard/home every CRM exposes.',
  },
  {
    id: '/dashboard/leads',
    label: 'Leads & Contacts',
    tier: 'baseline',
    rationale: 'Core CRM record management.',
  },
  { id: '/dashboard/tasks', label: 'Tasks', tier: 'baseline', rationale: 'Task/todo tracking.' },
  {
    id: '/dashboard/deals',
    label: 'Deals Pipeline',
    tier: 'baseline',
    rationale: 'Pipeline / opportunity tracking.',
  },
  {
    id: '/dashboard/contracts',
    label: 'Contracts',
    tier: 'baseline',
    rationale: 'Contract records + e-sign (common in modern CRMs).',
  },
  {
    id: '/dashboard/inbox',
    label: 'Unified Inbox',
    tier: 'baseline',
    rationale: 'Unified comms inbox.',
  },
  {
    id: '/dashboard/campaigns',
    label: 'Drip Campaigns',
    tier: 'baseline',
    rationale: 'Email/SMS drip sequences — table stakes.',
  },
  { id: '/dashboard/listings', label: 'Listings', tier: 'baseline', rationale: 'Listing records.' },
  {
    id: '/dashboard/map',
    label: 'Lead Map',
    tier: 'baseline',
    rationale: 'Geographic lead/listing map.',
  },
  {
    id: '/dashboard/reporting',
    label: 'Reporting & Analytics',
    tier: 'baseline',
    rationale: 'Standard reporting.',
  },
  {
    id: '/dashboard/social',
    label: 'Social Connections',
    tier: 'baseline',
    rationale: 'Social account connect + posting.',
  },
  {
    id: '/dashboard/imports',
    label: 'Data Imports',
    tier: 'baseline',
    rationale: 'CSV/lead import.',
  },
  { id: '/dashboard/audit', label: 'Audit Trail', tier: 'baseline', rationale: 'Admin audit log.' },
  {
    id: '/dashboard/data-quality',
    label: 'Data Quality',
    tier: 'baseline',
    rationale: 'Dedup / data hygiene.',
  },

  // ---- enhanced: our edge (hidden by default, revealed by the switch) ----
  {
    id: '/trust-services',
    label: 'TSF Master Bundle',
    tier: 'enhanced',
    rationale: 'Trust-services offering — not a standard CRM feature.',
  },
  {
    id: '/trust-course',
    label: 'Trust Funding Course',
    tier: 'enhanced',
    rationale: 'Owned educational product, unique to us.',
  },
  {
    id: '/dashboard/marketing-studio',
    label: 'Marketing Studio',
    tier: 'enhanced',
    rationale: 'Deeper creative studio than the common CRM marketing tab.',
  },
  {
    id: '/dashboard/agent-websites?tab=ai-creator',
    label: 'AI Content Gen',
    tier: 'enhanced',
    rationale: 'Generative content pipeline beyond templated email.',
  },
  {
    id: '/dashboard/workflows?tab=marketing-media',
    label: 'Media Studio',
    tier: 'enhanced',
    rationale: 'Marketing-media pipeline (image/video workflow) — not in a baseline CRM.',
  },
  {
    id: '/dashboard/marketing?tab=text-codes',
    label: 'SMS Text Codes',
    tier: 'enhanced',
    rationale: 'SMS keyword/text-code capture.',
  },
  {
    id: '/dashboard/canva',
    label: 'Canva Designs',
    tier: 'enhanced',
    rationale: 'Embedded design editor integration.',
  },
  {
    id: '/dashboard/objections',
    label: 'Objection Handling',
    tier: 'enhanced',
    rationale: 'Structured objection-handling library + AI — beyond a baseline CRM.',
  },
  {
    id: '/dashboard/workflows?tab=foreclosure-intake',
    label: 'Foreclosures',
    tier: 'enhanced',
    rationale: 'Foreclosure-intake pipeline — niche, unique to us.',
  },
  {
    id: '/dashboard/property-data',
    label: 'Property Data',
    tier: 'enhanced',
    rationale: 'Enriched property data / comps.',
  },
  {
    id: '/dashboard/calculators',
    label: 'Investment Calculators',
    tier: 'enhanced',
    rationale: 'Calculator suite (30+) — beyond a baseline CRM.',
  },
  {
    id: '/dashboard/leaderboard',
    label: 'Leaderboard',
    tier: 'enhanced',
    rationale: 'Gamification / team leaderboard.',
  },
  {
    id: '/dashboard/workflows',
    label: 'Workflows',
    tier: 'enhanced',
    rationale:
      'Guided workflow wizards (listing-entry, offer-draft, foreclosure, media) — our orchestration edge.',
  },
  {
    id: '/dashboard/agent-studio',
    label: 'Agent Studio',
    tier: 'enhanced',
    rationale: 'AI agent authoring studio.',
  },
  {
    id: '/dashboard/settings/ai-memory',
    label: 'AI Memory',
    tier: 'enhanced',
    rationale: 'Per-workspace AI memory controls.',
  },
  {
    id: '/dashboard/settings/ai-models',
    label: 'AI Models',
    tier: 'enhanced',
    rationale: 'Multi-model provider routing.',
  },
  {
    id: '/dashboard/settings/mcp',
    label: 'MCP',
    tier: 'enhanced',
    rationale: 'Model Context Protocol tool surface — unique.',
  },
];

/**
 * Resolve the active mode from the environment. Mirrors `isBillingCheckoutArmed`:
 * disarmed by default — the product shows COMPETITOR PARITY unless the owner has
 * explicitly opted into the enhanced reveal (`UI_FEATURE_MODE=enhanced`).
 */
export function resolveUiFeatureMode(
  env: Record<string, string | undefined> = process.env,
): UiFeatureMode {
  // Check the server key first, then the NEXT_PUBLIC_ (client-inlined) key so the
  // client nav can resolve the same switch without a server round-trip. Either one
  // set to 'enhanced' reveals the enhanced tier; otherwise default to parity.
  const raw = env.UI_FEATURE_MODE ?? env.NEXT_PUBLIC_UI_FEATURE_MODE;
  // Explicit canonical value decides - including an explicit 'parity', which
  // must be able to deny even when the alias says otherwise.
  if (raw != null && raw.trim() !== '') {
    return raw.trim().toLowerCase() === 'enhanced' ? 'enhanced' : 'parity';
  }
  // Bridge (2026-12-09): the doctrine was implemented twice in parallel
  // (this registry module + src/lib/ui-mode.ts) under different env names.
  // Before this bridge, `UI_MODE=innovation` revealed NOTHING in the nav - a
  // deployer flipping the wrong name got silence. Honor both names; the
  // documented canonical is UI_FEATURE_MODE (this module owns the registry).
  // Reconciliation note lives in docs/PARITY.md "dual implementations".
  if (env.UI_MODE?.trim().toLowerCase() === 'innovation') return 'enhanced';
  return 'parity';
}

/**
 * Whether a feature is visible in the given mode. `baseline` is always visible
 * (that is the parity contract); `enhanced` only when the switch is on.
 */
export function isFeatureVisible(
  feature: Pick<FeatureDefinition, 'tier'>,
  mode: UiFeatureMode,
): boolean {
  return feature.tier === 'baseline' || mode === 'enhanced';
}

/** The features visible in a mode (used by the nav to filter). */
export function getVisibleFeatures(mode: UiFeatureMode): FeatureDefinition[] {
  return FEATURE_REGISTRY.filter((f) => isFeatureVisible(f, mode));
}

/** The enhanced features that the switch reveals (for a "what's behind the switch" panel). */
export function getEnhancedFeatures(): FeatureDefinition[] {
  return FEATURE_REGISTRY.filter((f) => f.tier === 'enhanced');
}
