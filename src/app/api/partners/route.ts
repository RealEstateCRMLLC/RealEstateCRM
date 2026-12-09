import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceRole, requireWorkspaceAccess, workspaceErrorResponse } from '@/lib/workspace-access';
import { AppRole } from '@/lib/permissions';

// Partner directory + writes are workspace data: authenticated
// session required, scoped to the caller's workspace.
async function requireAccess() {
  const session = await getServerSession(authOptions);
  return requireWorkspaceAccess(session);
}

// Partner CREATE/DELETE are brokerage-level trust decisions (they shape who
// can be given portal access), so writes require BROKER+. Reads stay at plain
// workspace membership - everyone can see the partner directory. Wired
// 2026-12-08: requireWorkspaceRole existed but ZERO routes used it, leaving
// partner management open to every member (enforcement gap).
async function requireBroker() {
  const session = await getServerSession(authOptions);
  return requireWorkspaceRole(session, AppRole.BROKER);
}

function accessError(e: unknown) {
  const mapped = workspaceErrorResponse(e);
  if (mapped) return mapped;
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  let access;
  try {
    access = await requireAccess();
  } catch (e) {
    return accessError(e);
  }
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');

  const partners = await prisma.partner.findMany({
    where: {
      workspaceId: access.workspaceId,
      ...(type && { type }),
      isActive: true,
    },
    include: { referrals: true, permissions: true },
    orderBy: { companyName: 'asc' },
  });
  return NextResponse.json(partners);
}

export async function POST(request: NextRequest) {
  let access;
  try {
    access = await requireBroker();
  } catch (e) {
    return accessError(e);
  }
  let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
  const { companyName, contactName, email, phone, type, licenseNumber, address, website, notes } = body;

  if (!companyName || !type) {
    return NextResponse.json({ error: 'companyName, type required' }, { status: 400 });
  }

  const partner = await prisma.partner.create({
    data: { companyName, contactName, email, phone, type, licenseNumber, address, website, notes, workspaceId: access.workspaceId },
  });
  return NextResponse.json(partner, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  let access;
  try {
    access = await requireBroker();
  } catch (e) {
    return accessError(e);
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const existing = await prisma.partner.findUnique({ where: { id } });
  if (!existing || existing.workspaceId !== access.workspaceId) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });
  await prisma.partner.update({ where: { id }, data: { isActive: false } });
  return NextResponse.json({ success: true });
}
