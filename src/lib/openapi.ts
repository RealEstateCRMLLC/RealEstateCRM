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
  '/api/leads': {
    get: {
      tags: ['leads'],
      summary: 'List leads',
      description: 'Returns the lead queue for the current workspace (paginated/filterable).',
      responses: {
        '200': { description: 'Lead list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['leads'],
      summary: 'Create a lead',
      description: 'Creates a new lead record.',
      responses: {
        '201': { description: 'Lead created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
  },
  '/api/listings': {
    get: {
      tags: ['listings'],
      summary: 'List listings',
      description: 'Returns property listings for the workspace.',
      responses: {
        '200': { description: 'Listing list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['listings'],
      summary: 'Create a listing',
      description: 'Creates a property listing record.',
      responses: {
        '201': { description: 'Listing created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    patch: {
      tags: ['listings'],
      summary: 'Update a listing',
      description: 'Partially updates a listing (e.g. status, commission fields).',
      responses: {
        '200': { description: 'Listing updated.' },
        '404': { description: 'Not found.' },
      },
    },
  },
  '/api/mls/connections': {
    get: {
      tags: ['mls'],
      summary: 'List MLS connections',
      description:
        'Per-agent MLS (RESO) connections for the workspace. Secrets are stored encrypted and never returned.',
      responses: {
        '200': { description: 'Connection list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['mls'],
      summary: 'Create an MLS connection',
      description: 'Registers a RESO token / OAuth / Member-ID-only connection for an agent.',
      responses: {
        '201': { description: 'Connection created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    patch: {
      tags: ['mls'],
      summary: 'Update an MLS connection',
      description: 'Updates connection settings (e.g. enabled, feed options).',
      responses: {
        '200': { description: 'Connection updated.' },
        '404': { description: 'Not found.' },
      },
    },
    delete: {
      tags: ['mls'],
      summary: 'Delete an MLS connection',
      description: 'Removes a connection and its encrypted secret.',
      responses: {
        '200': { description: 'Connection deleted.' },
        '404': { description: 'Not found.' },
      },
    },
  },
  '/api/offers': {
    get: {
      tags: ['offers'],
      summary: 'List offers',
      description: 'Returns offer records for the workspace.',
      responses: {
        '200': { description: 'Offer list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['offers'],
      summary: 'Create an offer',
      description: 'Creates an offer record.',
      responses: {
        '201': { description: 'Offer created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    patch: {
      tags: ['offers'],
      summary: 'Update an offer',
      description: 'Partially updates an offer (e.g. status, amount).',
      responses: { '200': { description: 'Offer updated.' }, '404': { description: 'Not found.' } },
    },
  },
  '/api/esign': {
    get: {
      tags: ['esign'],
      summary: 'List e-sign envelopes',
      description: 'Returns signature envelope records for the workspace.',
      responses: {
        '200': { description: 'Envelope list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['esign'],
      summary: 'Create an e-sign envelope',
      description: 'Creates a signature envelope and issues per-recipient signing links.',
      responses: {
        '201': { description: 'Envelope created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    patch: {
      tags: ['esign'],
      summary: 'Update an e-sign envelope',
      description: 'Updates envelope metadata / recipient state.',
      responses: {
        '200': { description: 'Envelope updated.' },
        '404': { description: 'Not found.' },
      },
    },
    delete: {
      tags: ['esign'],
      summary: 'Delete an e-sign envelope',
      description: 'Removes an envelope.',
      responses: {
        '200': { description: 'Envelope deleted.' },
        '404': { description: 'Not found.' },
      },
    },
  },
  '/api/esign/sign/{token}': {
    get: {
      tags: ['esign'],
      summary: 'Load a signing session by token',
      description:
        'Public token-scoped endpoint that returns the document + fields a recipient is asked to sign. The token authorizes exactly one envelope/recipient.',
      responses: {
        '200': { description: 'Signing payload.' },
        '404': { description: 'Invalid or expired token.' },
      },
    },
    post: {
      tags: ['esign'],
      summary: 'Submit a signed document',
      description:
        'Records the recipient signature + field values for the token, advancing the envelope state.',
      responses: {
        '200': { description: 'Signature recorded.' },
        '400': { description: 'Invalid submission.' },
        '404': { description: 'Invalid or expired token.' },
      },
    },
  },
  '/api/mcp': {
    post: {
      tags: ['mcp'],
      summary: 'MCP JSON-RPC dispatch endpoint',
      description:
        'Single endpoint that dispatches Model Context Protocol JSON-RPC calls to registered workspace tools (create_lead, search_contacts, etc.). Returns a JSON-RPC envelope with result or a -3260x error code.',
      responses: {
        '200': { description: 'JSON-RPC envelope with result.' },
        '400': { description: 'JSON-RPC parse/invalid-request error (-32700/-32600).' },
        '404': { description: 'Unknown tool (-32601).' },
      },
    },
  },
  '/api/mcp/token': {
    get: {
      tags: ['mcp'],
      summary: 'List MCP tokens (metadata only)',
      description: 'Returns MCP token metadata (name, status, expiry) — never the token value.',
      responses: {
        '200': { description: 'Token metadata list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['mcp'],
      summary: 'Issue an MCP token',
      description:
        'Creates a scoped MCP token for external tool access. The value is returned once at creation.',
      responses: {
        '201': { description: 'Token created (value returned once).' },
        '400': { description: 'Invalid payload.' },
      },
    },
    delete: {
      tags: ['mcp'],
      summary: 'Revoke an MCP token',
      description: 'Revokes a token so it can no longer authenticate.',
      responses: { '200': { description: 'Token revoked.' }, '404': { description: 'Not found.' } },
    },
  },
  '/api/crm-records': {
    get: {
      tags: ['crm-records'],
      summary: 'List CRM records',
      description: 'Unified CRM record query (contacts/leads/deals) for the workspace.',
      responses: {
        '200': { description: 'Record list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
  },
  '/api/search': {
    get: {
      tags: ['search'],
      summary: 'Global search',
      description: 'Cross-entity search across the workspace (contacts, listings, deals, docs).',
      responses: {
        '200': { description: 'Search results.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
  },
  '/api/workflows/{workflowId}': {
    get: {
      tags: ['workflows'],
      summary: 'Get workflow session state',
      description: 'Returns the current state + step cursor for a workflow session.',
      responses: {
        '200': { description: 'Workflow state.' },
        '404': { description: 'Unknown workflow.' },
      },
    },
    put: {
      tags: ['workflows'],
      summary: 'Advance / update workflow state',
      description: 'Applies a state transition or field update to a workflow session.',
      responses: {
        '200': { description: 'Workflow updated.' },
        '400': { description: 'Invalid transition.' },
        '404': { description: 'Unknown workflow.' },
      },
    },
  },
  '/api/workflows/media-pipeline': {
    post: {
      tags: ['workflows'],
      summary: 'Start / advance the media pipeline',
      description:
        'Drives the marketing-media workflow pipeline (a workflow-routes state machine).',
      responses: {
        '200': { description: 'Pipeline advanced.' },
        '400': { description: 'Invalid action.' },
      },
    },
  },
  '/api/partners': {
    get: {
      tags: ['partners'],
      summary: 'List partners',
      description: 'Returns partner records (co-brokers, vendors, affiliates) for the workspace.',
      responses: {
        '200': { description: 'Partner list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['partners'],
      summary: 'Create a partner',
      description: 'Creates a partner record.',
      responses: {
        '201': { description: 'Partner created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    delete: {
      tags: ['partners'],
      summary: 'Delete a partner',
      description: 'Removes a partner record.',
      responses: {
        '200': { description: 'Partner deleted.' },
        '404': { description: 'Not found.' },
      },
    },
  },
  '/api/social': {
    get: {
      tags: ['social'],
      summary: 'List social posts/accounts',
      description: 'Returns connected social accounts or scheduled posts for the workspace.',
      responses: {
        '200': { description: 'Social records.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['social'],
      summary: 'Create / schedule a social post',
      description: 'Creates or schedules a social-media post.',
      responses: {
        '201': { description: 'Post created.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    delete: {
      tags: ['social'],
      summary: 'Delete a social record',
      description: 'Removes a post or disconnects an account.',
      responses: { '200': { description: 'Deleted.' }, '404': { description: 'Not found.' } },
    },
  },
  '/api/reporting': {
    get: {
      tags: ['reporting'],
      summary: 'Reporting metrics',
      description: 'Returns dashboard/reporting metrics for the workspace.',
      responses: {
        '200': { description: 'Reporting payload.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
  },
  '/api/data-quality': {
    get: {
      tags: ['data-quality'],
      summary: 'Data-quality signals',
      description:
        'Returns data-quality findings (missing fields, duplicates, stale records) for the workspace.',
      responses: {
        '200': { description: 'Data-quality report.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
  },
  '/api/agents/handshake': {
    post: {
      tags: ['agents'],
      summary: 'Agent handshake',
      description: 'Establishes an agent-to-agent session/handshake for coordinated work.',
      responses: {
        '200': { description: 'Handshake accepted.' },
        '400': { description: 'Invalid handshake.' },
      },
    },
  },
  '/api/gamification': {
    get: {
      tags: ['gamification'],
      summary: 'Get gamification state',
      description: 'Returns points/badges/leaderboard stats for the workspace or user.',
      responses: {
        '200': { description: 'Gamification state.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['gamification'],
      summary: 'Award / record a gamification event',
      description: 'Records an event that updates points or unlocks a badge.',
      responses: {
        '201': { description: 'Event recorded.' },
        '400': { description: 'Invalid payload.' },
      },
    },
  },
  '/api/idx': {
    get: {
      tags: ['idx'],
      summary: 'IDX property search',
      description: 'Public/agent IDX property search feed.',
      responses: {
        '200': { description: 'Property results.' },
        '400': { description: 'Invalid query.' },
      },
    },
  },
  '/api/inbox': {
    get: {
      tags: ['inbox'],
      summary: 'List inbox items',
      description: 'Returns unified inbox messages for the workspace.',
      responses: {
        '200': { description: 'Inbox items.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    patch: {
      tags: ['inbox'],
      summary: 'Update inbox item state',
      description: 'Marks an inbox item read/archived/dismissed.',
      responses: { '200': { description: 'Item updated.' }, '404': { description: 'Not found.' } },
    },
  },
  '/api/branding': {
    get: {
      tags: ['branding'],
      summary: 'Get branding config',
      description: 'Returns the workspace white-label branding (logo, colors, domain).',
      responses: {
        '200': { description: 'Branding config.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    put: {
      tags: ['branding'],
      summary: 'Update branding config',
      description: 'Replaces the workspace branding settings.',
      responses: {
        '200': { description: 'Branding updated.' },
        '400': { description: 'Invalid payload.' },
      },
    },
  },
  '/api/uploads': {
    get: {
      tags: ['uploads'],
      summary: 'List uploads',
      description: 'Returns uploaded file records for the workspace.',
      responses: {
        '200': { description: 'Upload list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['uploads'],
      summary: 'Upload a file',
      description: 'Stores a file and records it (multipart or JSON payload).',
      responses: {
        '201': { description: 'Upload stored.' },
        '400': { description: 'Invalid or empty file.' },
      },
    },
  },
  '/api/vault': {
    get: {
      tags: ['vault'],
      summary: 'List vault entries (metadata)',
      description: 'Returns credential/secret entry METADATA only — never secret values.',
      responses: {
        '200': { description: 'Vault entry list.' },
        '401': { description: 'Unauthenticated.' },
      },
    },
    post: {
      tags: ['vault'],
      summary: 'Store a vault entry',
      description: 'Stores a secret (encrypted at rest).',
      responses: {
        '201': { description: 'Entry stored.' },
        '400': { description: 'Invalid payload.' },
      },
    },
    delete: {
      tags: ['vault'],
      summary: 'Delete a vault entry',
      description: 'Removes a secret entry.',
      responses: { '200': { description: 'Entry deleted.' }, '404': { description: 'Not found.' } },
    },
  },
  '/api/integrations/leads': {
    post: {
      tags: ['integrations'],
      summary: 'Ingest leads from an external source',
      description:
        'Webhook/ingestion endpoint that imports leads from an external provider (e.g. MyPlusLeads).',
      responses: {
        '200': { description: 'Leads ingested.' },
        '400': { description: 'Invalid payload.' },
      },
    },
  },
  '/api/integrations/content': {
    post: {
      tags: ['integrations'],
      summary: 'Ingest content from an external source',
      description:
        'Webhook/ingestion endpoint that imports content items from an external provider.',
      responses: {
        '200': { description: 'Content ingested.' },
        '400': { description: 'Invalid payload.' },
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
