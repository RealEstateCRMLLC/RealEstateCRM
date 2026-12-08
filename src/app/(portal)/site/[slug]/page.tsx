import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { getAgentSeat } from '@/lib/agent-seats';
import { SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site-url';
import LandingPagePortalClient from '@/components/websites/LandingPagePortalClient';
import ShareWidget from '@/components/ShareWidget';

type PageProps = {
  params: Promise<{ slug: string }>;
};

// Dynamic OG metadata per landing page — shared links render with
// the page title and a rich preview on Facebook/LinkedIn/X.
export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { slug } = await props.params;
  // Agent seats live outside the LandingPage table (see src/lib/agent-seats).
  // Without this branch every agent page shipped a "Page Not Found" title in
  // the browser tab, search results and OG shares while its body rendered
  // fine (caught 2026-12-02 by the route-manifest audit).
  const seat = getAgentSeat(slug);
  if (seat) {
    const title = `${seat.name} - Excel Legacy Realty Group`;
    const url = `${SITE_URL}/site/${slug}`;
    return {
      title,
      description: `Connect directly with ${seat.name} (${seat.role}) for custom property marketing, listings sync, and virtual walkthroughs.`,
      // v0.67.108: self-referential canonical + og:url (live-measured gap: these pages
      // had zero canonical/og:url while the sitemap registry exposes them to crawlers).
      alternates: { canonical: url },
      openGraph: {
        title,
        description: `Connect directly with ${seat.name} (${seat.role}).`,
        type: 'website',
        url,
        images: [DEFAULT_OG_IMAGE],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description: `Connect directly with ${seat.name} (${seat.role}).`,
        images: [DEFAULT_OG_IMAGE],
      },
    };
  }
  const landingPage = await prisma.landingPage.findUnique({
    where: { slug },
    select: { title: true, blocks: true },
  });
  if (!landingPage) return { title: 'Page Not Found' };
  const landingUrl = `${SITE_URL}/site/${slug}`;
  return {
    title: landingPage.title,
    description: 'Excel Legacy Realty Group - ' + landingPage.title,
    alternates: { canonical: landingUrl },
    openGraph: {
      title: landingPage.title,
      description: 'Excel Legacy Realty Group - ' + landingPage.title,
      type: 'website',
      url: landingUrl,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: landingPage.title,
      description: 'Excel Legacy Realty Group - ' + landingPage.title,
    },
  };
}

export default async function PublicLandingPage(props: PageProps) {
  const resolvedParams = await props.params;
  const { slug } = resolvedParams;

  // Handle agent seats dynamic routing simulation
  if (slug.startsWith('agent-')) {
    const agent = getAgentSeat(slug);

    if (!agent) {
      notFound();
    }

    // Default agent blocks layout
    const agentBlocks = [
      {
        id: 'header',
        type: 'HEADER',
        title: `${agent.name} - Excel Legacy Realty Group`,
        subtitle: `Connect directly with ${agent.name} (${agent.role}) for custom property marketing, listings sync, and virtual walkthroughs.`,
      },
      // v0.67.97: the old default blocks shipped a "Client Testimonial Tour" VIDEO
      // block whose URL was the dQw4w9WgXcQ placeholder (a rickroll) — live on
      // production seat pages where prospects click "testimonial tour". A fabricated
      // testimonial is worse than none (same honesty rule as the address-fabrication
      // pin): the block is gone until a REAL testimonial video exists.
      {
        id: 'property',
        type: 'PROPERTY',
        address: 'Featured Listing Detroit Area, MI',
        price: 395000,
        beds: 3,
        baths: 2,
        remarks: `Connect with our Excel Legacy team member. Call cell: ${agent.phone} or email: ${agent.email}.`,
      },
      {
        id: 'leadCapture',
        type: 'LEAD_CAPTURE',
        ctaText: `Schedule Consultation with ${agent.name}`,
      },
    ];

    // Grab first workspace as default
    const workspaces = await prisma.workspace.findMany({ take: 1 });
    const workspaceId = workspaces[0]?.id || 'default';

    return (
      <>
        {/* JSON-LD for agent pages */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'RealEstateAgent',
              name: agent.name,
              email: agent.email,
              telephone: agent.phone,
              jobTitle: agent.role,
              worksFor: {
                '@type': 'Organization',
                name: 'Excel Legacy Realty Group',
              },
            }),
          }}
        />
        <LandingPagePortalClient
          pageTitle={`${agent.name} Site`}
          blocksJson={JSON.stringify(agentBlocks)}
          workspaceId={workspaceId}
        />
      </>
    );
  }

  const landingPage = await prisma.landingPage.findUnique({
    where: { slug },
  });

  if (!landingPage) {
    notFound();
  }

  return (
    <>
      {/* JSON-LD structured data for search engines */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: landingPage.title,
            description: 'Excel Legacy Realty Group - ' + landingPage.title,
            url: (process.env.NEXT_PUBLIC_APP_URL || '') + '/site/' + slug,
            publisher: {
              '@type': 'Organization',
              name: 'Excel Legacy Realty Group',
            },
          }),
        }}
      />
      {landingPage.fbPixelId && (
        <script
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${landingPage.fbPixelId}');
              fbq('track', 'PageView');
            `,
          }}
        />
      )}
      <LandingPagePortalClient
        pageTitle={landingPage.title}
        blocksJson={landingPage.blocks}
        workspaceId={landingPage.workspaceId}
      />
      {/* Social share bar — drives organic traffic from shared links */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        <ShareWidget
          url={(process.env.NEXT_PUBLIC_APP_URL || '') + '/site/' + slug}
          title={landingPage.title}
          description={''}
        />
      </div>
    </>
  );
}
export const revalidate = 0;
