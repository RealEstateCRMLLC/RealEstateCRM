/**
 * Agent seat registry for the /site/[slug] dynamic route.
 *
 * Why this exists: the page body had this map inline, but `generateMetadata`
 * only queried the LandingPage table — so every live agent page shipped with
 * a "Page Not Found" browser/tab/OG title while its body rendered correctly
 * (caught by the 2026-12-02 route-manifest audit). Single source of truth for
 * both metadata and body rendering; add seats here only.
 */

export type AgentSeat = {
  name: string;
  email: string;
  phone: string;
  role: string;
};

const AGENT_SEATS: Record<string, AgentSeat> = {
  'agent-hank-mendez': {
    name: 'Hank Mendez',
    email: 'hankrealtyexec@gmail.com',
    phone: '586-405-3333',
    role: 'Broker / Team Leader',
  },
  'agent-harry-kourlos': {
    name: 'Harry Kourlos',
    email: 'harryrealtyexec@gmail.com',
    phone: '586-883-3333',
    role: 'Realtor Associate',
  },
  'agent-don-sobieski': {
    name: 'Don Sobieski',
    email: 'realtordon26@gmail.com',
    phone: '586-306-0051',
    role: 'Listing Agent',
  },
};

/** Resolve an agent-seat slug (e.g. 'agent-hank-mendez'); null when unknown. */
export function getAgentSeat(slug: string): AgentSeat | null {
  return AGENT_SEATS[slug] ?? null;
}

/** All seat slugs — used by audit tooling to enumerate /site/* instances. */
export function listAgentSeatSlugs(): string[] {
  return Object.keys(AGENT_SEATS);
}
