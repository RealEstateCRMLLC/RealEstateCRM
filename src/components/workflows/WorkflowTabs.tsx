"use client";

/**
 * WorkflowTabs — tab chrome for the consolidated /dashboard/workflows page.
 *
 * Why: the four guided wizards used to be separate routes at two URL
 * depths. They are now tabs of one page; this bar is the only client
 * piece — switching tabs is a server navigation (?tab=<slug>) so each
 * wizard keeps its own server-side data fetch and draft persistence.
 * Tabs carry tooltips so first-time operators know what lives where.
 */

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { WORKFLOW_SLUGS, WORKFLOW_TAB_LABELS, type WorkflowSlug } from '@/lib/workflow-routes';

const TAB_TOOLTIPS: Record<string, string> = {
  overview: 'Wizard catalog, connected automation engines, and your resumable sessions.',
  'foreclosure-intake':
    'Capture Macomb County foreclosure notices verbatim and gate Lofty sync behind human review.',
  'offer-draft':
    'Draft purchase agreements from a lead or deal with validation and e-sign routing.',
  'listing-entry':
    'Step-by-step MLS listing creation with photo prep, remarks, and submission checks.',
  'marketing-media':
    'Photo → storyboard → AI promo video pipeline with FFmpeg and social publishing.',
};

type TabId = WorkflowSlug | 'overview';

export default function WorkflowTabs({ active }: { active: TabId }) {
  const router = useRouter();
  const tabs: TabId[] = ['overview', ...WORKFLOW_SLUGS];

  return (
    <TooltipProvider delayDuration={150}>
      {/* role=tablist semantics: this is a visual tab strip backed by URL
          navigation, so each tab is a real link target (shareable). */}
      <div role="tablist" aria-label="Workflow wizards" className="flex flex-wrap gap-1.5 border-b border-border pb-2">
        {tabs.map((tab) => {
          const label = tab === 'overview' ? 'Overview' : WORKFLOW_TAB_LABELS[tab];
          const isActive = active === tab;
          return (
            <Tooltip key={tab}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() =>
                    router.push(tab === 'overview' ? '/dashboard/workflows' : `/dashboard/workflows?tab=${tab}`)
                  }
                  className={
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors border ' +
                    (isActive
                      ? 'bg-primary/15 text-primary border-primary/25'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground border-transparent')
                  }
                >
                  {label}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-[240px]">
                <p className="text-xs leading-relaxed">{TAB_TOOLTIPS[tab]}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
