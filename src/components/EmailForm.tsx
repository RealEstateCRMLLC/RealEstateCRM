// Client component: uses useState/useRef and closes over toast. The directive was
// implicit (worked only because every importer happened to be client-side) — v0.67.89
// makes it explicit so a future server-component import cannot silently break the
// boundary. Its inline form `action` arrow is SAFE here: client-component props never
// cross the RSC serialization boundary (see the guard in hydration-determinism.test.mts).
'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { sendEmailAction } from '@/lib/actions/email';

export default function EmailForm({ leadId, email }: { leadId?: string; email?: string | null }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [customEmail, setCustomEmail] = useState(email || '');

  const targetEmail = email || customEmail;

  return (
    <form
      ref={formRef}
      action={async (data) => {
        if (!targetEmail) {
          toast.error('No email address entered.');
          return;
        }
        // Force the email parameter if it was manually typed
        if (!data.get('email')) {
          data.set('email', targetEmail);
        }
        const promise = sendEmailAction(data);
        toast.promise(promise, {
          loading: 'Sending Email...',
          // Inspect the RESOLVED value: sendEmailAction returns (not throws) for provider failures,
          // and returns mode:'SIMULATION' when nothing is actually delivered. Reporting a flat
          // "sent successfully" here was a false success in both cases (false-success class).
          success: (result: { error?: string; mode?: string }) =>
            result?.error
              ? `Email failed: ${result.error}`
              : result?.mode === 'SIMULATION'
                ? 'Email simulated (NOT delivered) — no email provider configured.'
                : 'Email sent successfully!',
          error: 'Failed to send email.',
        });
        await promise;
        formRef.current?.reset();
        if (!email) setCustomEmail('');
      }}
      className="border border-border rounded-xl p-4 bg-muted/5 animate-in fade-in duration-200"
    >
      <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
        <span className="text-primary">✉️</span> Draft Email Message
      </h3>
      {leadId && <input type="hidden" name="leadId" value={leadId} />}
      <input type="hidden" name="email" value={targetEmail || ''} />

      {!email && (
        <div className="mb-3">
          <label className="text-[10px] text-muted-foreground uppercase font-bold block mb-1">
            Recipient Email
          </label>
          <input
            type="email"
            value={customEmail}
            onChange={(e) => setCustomEmail(e.target.value)}
            className="w-full p-2.5 bg-background border border-border rounded-md text-sm focus:ring-1 focus:ring-primary focus:outline-none"
            placeholder="e.g. client@example.com"
            required
          />
        </div>
      )}

      <div className="mb-3">
        <label className="text-[10px] text-muted-foreground uppercase font-bold block mb-1">
          Subject
        </label>
        <input
          type="text"
          name="subject"
          className="w-full p-2.5 bg-background border border-border rounded-md text-sm focus:ring-1 focus:ring-primary focus:outline-none"
          placeholder="CRM Follow-up"
          disabled={!targetEmail}
        />
      </div>

      <div className="mb-4">
        <label className="text-[10px] text-muted-foreground uppercase font-bold block mb-1">
          Message Content
        </label>
        <textarea
          name="message"
          className="w-full h-32 p-3 bg-background border border-border rounded-md text-sm focus:ring-1 focus:ring-primary focus:outline-none"
          placeholder={
            targetEmail ? `Type email to ${targetEmail}...` : 'Type email content here...'
          }
          disabled={!targetEmail}
          required
        ></textarea>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!targetEmail}
          className="px-4 py-2 bg-primary text-primary-foreground font-bold text-sm rounded-md disabled:opacity-50 hover:bg-primary/90 transition-colors"
        >
          Send Email
        </button>
      </div>
    </form>
  );
}
