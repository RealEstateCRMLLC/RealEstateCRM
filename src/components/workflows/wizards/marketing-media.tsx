/**
 * Media Studio wizard — tab panel of /dashboard/workflows.
 *
 * Extracted from the former standalone route src/app/workflows/marketing-media
 * so the pipeline renders inside the dashboard shell on the consolidated
 * workflows page. The heavy page header is gone — the consolidated page
 * supplies the shared header/tab chrome; this keeps only a compact
 * pipeline-specific intro.
 */

import { requireWorkspaceAccess } from '@/lib/workspace-access';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ImageWorkflow } from '@/components/media-pipeline/image-workflow';
import { VideoWorkflow } from '@/components/media-pipeline/video-workflow';
import { IntegrationWorkflow } from '@/components/media-pipeline/integration-workflow';
import { PipelineTriggerPanel } from '@/components/media-pipeline/pipeline-trigger-panel';
import prisma from '@/lib/prisma';
import type { WizardSearchParams } from './crm-context';

export default async function MarketingMediaWizard(props: { searchParams?: WizardSearchParams }) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);

  const searchParams = props.searchParams ?? undefined;
  const listingId = typeof searchParams?.listingId === 'string' ? searchParams.listingId : undefined;

  const deals = await prisma.deal.findMany({
    where: { workspaceId: access.workspaceId },
    select: { id: true, title: true },
  });

  return (
    <div className="space-y-10 pb-12">
      <div>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Generate branded property variations, assemble reels, and publish to your landing pages
          and social channels seamlessly.
        </p>
        {listingId && (
          <div className="mt-3 text-xs font-semibold text-primary uppercase tracking-wide bg-primary/10 border border-primary/20 inline-block px-3 py-1.5 rounded-md">
            Active Listing Context: {listingId}
          </div>
        )}
      </div>

      <section>
        <PipelineTriggerPanel deals={deals} activeListingId={listingId} />
      </section>

      <section>
        <ImageWorkflow listingId={listingId} />
      </section>

      <hr className="border-border" />

      <section>
        <VideoWorkflow listingId={listingId} />
      </section>

      <hr className="border-border" />

      <section>
        <IntegrationWorkflow listingId={listingId} />
      </section>
    </div>
  );
}
