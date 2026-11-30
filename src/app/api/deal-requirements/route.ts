import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess, workspaceErrorResponse } from '@/lib/workspace-access';

/**
 * Deal Requirements API
 * Track closing requirements (title, inspection, appraisal, etc.) per deal.
 * GET: list requirements for a deal.
 * POST: add a requirement.
 * PUT: update requirement status.
 * DELETE: remove a requirement.
 *
 * Auth: every handler requires an authenticated workspace session and the
 * parent deal must belong to the caller's workspace (404 otherwise). This
 * answered — and accepted writes/deletes from — anonymous callers.
 */
async function requireAccess() {
  const session = await getServerSession(authOptions);
  return requireWorkspaceAccess(session);
}

function accessError(e: unknown) {
  const mapped = workspaceErrorResponse(e);
  if (mapped) return mapped;
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

async function dealInWorkspace(dealId: string, workspaceId: string) {
  return prisma.deal.findFirst({ where: { id: dealId, workspaceId }, select: { id: true } });
}

export async function GET(request: NextRequest) {
  let access;
  try {
    access = await requireAccess();
  } catch (e) {
    return accessError(e);
  }
  const { searchParams } = new URL(request.url);
  const dealId = searchParams.get('dealId');
  if (!dealId) {
    return NextResponse.json({ error: 'dealId required' }, { status: 400 });
  }
  if (!(await dealInWorkspace(dealId, access.workspaceId))) {
    return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
  }

  const requirements = await prisma.dealRequirement.findMany({
    where: { dealId },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({ requirements });
}

export async function POST(request: NextRequest) {
  let access;
  try {
    access = await requireAccess();
  } catch (e) {
    return accessError(e);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { dealId, title, description, status, assignedTo, isRequired } = body;
  if (!dealId || !title) {
    return NextResponse.json({ error: 'dealId and title required' }, { status: 400 });
  }

  // The deal must exist AND belong to the caller's workspace.
  if (!(await dealInWorkspace(dealId, access.workspaceId))) {
    return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
  }

  const req = await prisma.dealRequirement.create({
    data: {
      dealId,
      title,
      description: description || null,
      status: status || 'PENDING',
      assignedTo: assignedTo || null,
      isRequired: isRequired !== false,
    },
  });

  return NextResponse.json({ id: req.id, created: true }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  let access;
  try {
    access = await requireAccess();
  } catch (e) {
    return accessError(e);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { id, status, title, description, assignedTo, isRequired } = body;
  if (!id) {
    return NextResponse.json({ error: 'id required' }, { status: 400 });
  }

  const existing = await prisma.dealRequirement.findFirst({
    where: { id, deal: { workspaceId: access.workspaceId } },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Requirement not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (status !== undefined) data.status = status;
  if (title !== undefined) data.title = title;
  if (description !== undefined) data.description = description;
  if (assignedTo !== undefined) data.assignedTo = assignedTo;
  if (isRequired !== undefined) data.isRequired = isRequired;

  const req = await prisma.dealRequirement.update({ where: { id }, data });
  return NextResponse.json({ id: req.id, updated: true });
}

export async function DELETE(request: NextRequest) {
  let access;
  try {
    access = await requireAccess();
  } catch (e) {
    return accessError(e);
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'id required' }, { status: 400 });
  }

  const existing = await prisma.dealRequirement.findFirst({
    where: { id, deal: { workspaceId: access.workspaceId } },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Requirement not found' }, { status: 404 });
  }

  await prisma.dealRequirement.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
