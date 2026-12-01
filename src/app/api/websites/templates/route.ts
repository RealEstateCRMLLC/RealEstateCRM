import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess, workspaceErrorResponse } from '@/lib/workspace-access';

// Website templates carry arbitrary HTML rendered into published sites:
// workspace session required, scoped to the caller's workspace. This
// listed and created templates anonymously for any workspaceId.
async function requireAccess() {
  const session = await getServerSession(authOptions);
  return requireWorkspaceAccess(session);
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
  const category = searchParams.get('category');

  const templates = await prisma.websiteTemplate.findMany({
    where: {
      workspaceId: access.workspaceId,
      ...(category && { category }),
      isActive: true,
    },
    orderBy: { name: 'asc' },
  });
  return NextResponse.json(templates);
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
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { name, category, html, css, thumbnail } = body;

  if (!name || !html) {
    return NextResponse.json({ error: 'name and html required' }, { status: 400 });
  }

  const template = await prisma.websiteTemplate.create({
    data: { name, category, html, css, thumbnail, workspaceId: access.workspaceId },
  });
  return NextResponse.json(template, { status: 201 });
}
