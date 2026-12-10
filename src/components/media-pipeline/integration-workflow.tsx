'use client';

import { Share2, Globe, Send } from 'lucide-react';

export function IntegrationWorkflow({ listingId: _listingId }: { listingId?: string }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* CRM Landing Page */}
      <div className="bg-background border border-border rounded-xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-secondary/10 rounded-lg">
            <Globe className="w-5 h-5 text-secondary" />
          </div>
          <h3 className="font-bold text-lg">CRM Property Site</h3>
        </div>
        <p className="text-sm text-muted-foreground flex-1">
          Automatically create or update the RealEstateCRM property site with the newly generated high-res images and 16:9 walkthrough video.
        </p>
        <div className="bg-muted/20 border border-border rounded-md p-3 text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between"><span>Status:</span> <span className="font-semibold text-amber-600">Not connected</span></div>
          <div className="flex justify-between"><span>Target:</span> <span className="font-mono">MISSING — no property site configured</span></div>
        </div>
        <button
          type="button"
          disabled
          title="No property site is configured for this listing yet. Connect a site under Settings → Websites."
          className="w-full bg-muted text-muted-foreground py-2 rounded-md font-semibold opacity-60 cursor-not-allowed"
        >
          Sync to CRM Site
        </button>
      </div>

      {/* Social Publishing */}
      <div className="bg-background border border-border rounded-xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Share2 className="w-5 h-5 text-primary" />
          </div>
          <h3 className="font-bold text-lg">Social Distribution</h3>
        </div>
        <p className="text-sm text-muted-foreground flex-1">
          Generate captions and distribute your 9:16 reels and branded graphics to Facebook, Instagram, and LinkedIn.
        </p>

        <div className="space-y-2">
          {[
            { id: 'facebook', label: 'Facebook Page' },
            { id: 'instagram', label: 'Instagram Reels' },
            { id: 'linkedin', label: 'LinkedIn Post' },
          ].map((ch) => (
            <div key={ch.id} className="flex items-center gap-2">
              <input type="checkbox" disabled className="rounded border-border bg-background text-primary opacity-50" />
              <span className="text-sm text-muted-foreground">{ch.label}</span>
              <span className="text-[10px] uppercase tracking-wide text-amber-600/80 ml-auto">Not linked</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          No social accounts are linked to this workspace yet. Connect them under Settings → Integrations to enable distribution.
        </p>

        <button
          type="button"
          disabled
          title="Social distribution requires at least one linked social account. Connect accounts under Settings → Integrations."
          className="w-full flex items-center justify-center gap-2 bg-muted text-muted-foreground py-2 rounded-md font-semibold opacity-60 cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
          Draft Social Posts
        </button>
      </div>

    </div>
  );
}
