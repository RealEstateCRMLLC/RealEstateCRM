import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess, workspaceErrorResponse } from '@/lib/workspace-access';

/**
 * Deal Stakeholders API
 * Track who is involved in a deal (title, lender, inspector, appraiser, client).
 * GET: list stakeholders for a deal.
 * POST: add a stakeholder.
 * PUT: update stakeholder role/permissions.
 * DELETE: remove a stakeholder.
 *
 * Auth: every handler requires an authenticated workspace session and the
 * parent deal must belong to the caller's workspace (404 otherwise). This
 * answered — including contact names/emails/phones — and accepted
 * writes/deletes from anonymous callers.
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

  const stakeholders = await prisma.dealStakeholder.findMany({
    where: { dealId },
    include: {
      contact: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({
    stakeholders: stakeholders.map(s => ({
      id: s.id,
      dealId: s.dealId,
      role: s.role,
      permissions: s.permissions,
      contact: s.contact,
      user: s.user,
    })),
  });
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

  const { dealId, contactId, userId, role, permissions } = body;
  if (!dealId || !role) {
    return NextResponse.json({ error: 'dealId and role required' }, { status: 400 });
  }

  // The deal must exist AND belong to the caller's workspace.
  if (!(await dealInWorkspace(dealId, access.workspaceId))) {
    return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
  }

  const stakeholder = await prisma.dealStakeholder.create({
    data: {
      dealId,
      contactId: contactId || null,
      userId: userId || null,
      role,
      permissions: permissions || 'VIEW_STATUS',
    },
  });

  return NextResponse.json({ id: stakeholder.id, created: true }, { status: 201 });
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

  const { id, role, permissions, contactId, userId } = body;
  if (!id) {
    return NextResponse.json({ error: 'id required' }, { status: 400 });
  }

  const existing = await prisma.dealStakeholder.findFirst({
    where: { id, deal: { workspaceId: access.workspaceId } },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Stakeholder not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (role !== undefined) data.role = role;
  if (permissions !== undefined) data.permissions = permissions;
  if (contactId !== undefined) data.contactId = contactId;
  if (userId !== undefined) data.userId = userId;

  const stakeholder = await prisma.dealStakeholder.update({ where: { id }, data });
  return NextResponse.json({ id: stakeholder.id, updated: true });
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

  const existing = await prisma.dealStakeholder.findFirst({
    where: { id, deal: { workspaceId: access.workspaceId } },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Stakeholder not found' }, { status: 404 });
  }

  await prisma.dealStakeholder.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
