import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/workspace-access';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  // IDOR fix (2026-12-02): the caller may only mark leads in THEIR workspace.
  // updateMany with the workspace in the WHERE — no blind update by id.
  const access = await requireWorkspaceAccess(session);

  const { id } = await params;

  try {
    const result = await prisma.lead.updateMany({
      where: { id, workspaceId: access.workspaceId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, lead: { id, isRead: true } });
  } catch (error: any) {
    console.error('Error marking lead as read:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
