/**
 * Legacy route for the marketing-media wizard.
 * The wizard is now a tab of the consolidated /dashboard/workflows page;
 * this stub preserves bookmarks and deep links (incl. CRM prefill params).
 */
import { redirect } from 'next/navigation';
import { workflowTabHref } from '@/lib/workflow-routes';

export default async function Page(props: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  redirect(workflowTabHref('marketing-media', searchParams));
}
