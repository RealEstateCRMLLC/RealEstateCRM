// Relative WITH the .ts extension: Node ESM (node --test) needs the explicit
// extension, and tsconfig sets allowImportingTsExtensions (the codebase convention,
// e.g. calculators.ts imports './format-display.ts'). The '@/' alias would not
// resolve under raw node --test in tests/api-docs-openapi.test.mts.
import { getProjectVersion } from './version.ts';

/**
 * Curated OpenAPI 3.0 starter spec (v0.1) — REAL, hand-verified coverage.
 *
 * WHY this exists: the API had no machine-readable reference at all (probing
 * /api/docs 404'd). This is a deliberately SMALL, honest starting point — it
 * documents only the endpoints that have been verified to exist (see
 * VERIFIED_BASELINE.md), each with its real HTTP methods.
 *
 * SCOPE, stated up front so no one mistakes this for more than it is: this is a
 * **curated starter**, NOT an auto-generated reference over all ~91 route files,
 * and NOT a schema-per-endpoint catalog. Every `paths` entry below was checked
 * against the actual `route.ts` before being added. Endpoints are added here only
 * after they are verified — the list is short on purpose rather than padded with
 * guessed or invented operations (the repo has been burned by invented API docs
 * before; see the NOT-IMPLEMENTED section of VERIFIED_BASELINE.md).
 *
 * Tag list = the real top-level `src/app/api/*` route groups (from `find`), so the
 * doc reflects the true API surface even where a group has no hand-written path
 * entry yet. A group with no `paths` entry simply has no curated spec yet — that
 * is honest, not a bug.
 */

/** Real, verified endpoints. Keep this list in lockstep with actual route.ts files. */
const VERIFIED_PATHS: Record<string, Record<string, unknown>> = {
  '/api/version': {
    get: {
      tags: ['version'],
      summary: 'Live deployed version string',
      description:
        'Public version-truth endpoint. Returns the running build version so a caller can compare live vs local VERSION.md. No-store: a cached response would lie about what is running.',
      responses: {
        '200': {
          description: 'The running version.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { version: { type: 'string', example: getProjectVersion() } },
                required: ['version'],
              },
            },
          },
        },
      },
    },
  },
  '/api/billing/checkout': {
    get: {
      tags: ['billing'],
      summary: 'Billing/checkout status',
      description:
        'Reports billing state. Billing is DISARMED by default — live charging requires an explicit owner-arming gate. See VERIFIED_BASELINE.md: billing is one-time Stripe checkout only (no recurring plans yet).',
      responses: {
        '200': { description: 'Billing status (armed/disarmed + checkout availability).' },
        '403': { description: 'Checkout disabled / not armed (no charge can be created).' },
      },
    },
    post: {
      tags: ['billing'],
      summary: 'Create a one-time Stripe checkout session',
      description:
        'Creates a one-time (not recurring) Stripe Checkout session for a USD amount. Behind the owner-arming gate.',
      responses: {
        '200': { description: 'Checkout session created (returns a Stripe URL).' },
        '403': { description: 'Billing disarmed — no session is created.' },
      },
    },
  },
  '/api/billing/webhook': {
    post: {
      tags: ['billing'],
      summary: 'Stripe webhook receiver',
      description: 'Handles Stripe checkout/session events and records them via the order store.',
      responses: {
        '200': { description: 'Event acknowledged.' },
        '400': { description: 'Invalid signature or payload.' },
      },
    },
  },
};

/** Real top-level API route groups (names taken from `find src/app/api -maxdepth 1 -type d`). */
const REAL_TAG_GROUPS = [
  'agentcore',
  'agents',
  'ai',
  'approvals',
  'audit',
  'auth',
  'avatar',
  'billing',
  'branding',
  'canva',
  'chat',
  'client-portal',
  'contentplanner',
  'crm-records',
  'cron',
  'data-quality',
  'deal-requirements',
  'deal-stakeholders',
  'esign',
  'export',
  'folder-detection',
  'gamification',
  'idx',
  'imports',
  'inbox',
  'integrations',
  'lead-gen',
  'leads',
  'listings',
  'mcp',
  'mls',
  'objections',
  'offers',
  'owned-properties',
  'partner-permissions',
  'partners',
  'posts',
  'property-data',
  'referrals',
  'reporting',
  'routing',
  'scoring',
  'search',
  'search-alerts',
  'skip-trace',
  'social',
  'sync-history',
  'sync-queue',
  'syndication',
  'system',
  'team',
  'universal',
  'uploads',
  'vault',
  'version',
  'voice',
  'voice-settings',
  'webhooks',
  'websites',
  'workflow-sessions',
  'workflows',
];

/**
 * Build the OpenAPI document. Pure function so it is unit-testable without a
 * running server (the test imports this directly and asserts on the structure).
 */
export function buildOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'aicrm API — curated starter reference',
      version: getProjectVersion(),
      description:
        'Curated, hand-verified OpenAPI starter. Covers only endpoints confirmed to exist ' +
        '(see VERIFIED_BASELINE.md). NOT auto-generated full coverage of every route, and NOT ' +
        'a per-endpoint schema catalog. Groups without a paths entry have no curated spec yet.',
    },
    // No servers block: the API is same-origin behind the app; a hardcoded host would drift.
    tags: REAL_TAG_GROUPS.map((name) => ({ name })),
    paths: VERIFIED_PATHS,
  };
}
