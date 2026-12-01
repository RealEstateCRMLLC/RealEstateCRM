import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess, workspaceErrorResponse } from '@/lib/workspace-access';

// GET is the documented public listing feed. Writes are workspace data:
// POST/PATCH require a session and are scoped to the caller's workspace
// (they created and edited listings anonymously in any workspace).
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
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get('workspaceId');
  const status = searchParams.get('status');
  const propertyType = searchParams.get('propertyType');
  const minPrice = searchParams.get('minPrice');
  const maxPrice = searchParams.get('maxPrice');

  const listings = await prisma.listing.findMany({
    where: {
      ...(workspaceId && { workspaceId }),
      ...(status && { status }),
      ...(propertyType && { propertyType }),
      ...(minPrice && { listPrice: { gte: parseFloat(minPrice) } }),
      ...(maxPrice && { listPrice: { lte: parseFloat(maxPrice) } }),
    },
    include: { offers: true },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(listings);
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
  const {
    mlsNumber, status, listPrice, address, city, state, zip,
    bedrooms, bathrooms, squareFeet, lotSize, yearBuilt, propertyType,
    description, photos, virtualTourUrl, listingAgentId, sellerContactId, listDate,
    commissionBps, buyerConcessionBps,
  } = body;
  const workspaceId = access.workspaceId;

  if (!address) {
    return NextResponse.json({ error: 'address required' }, { status: 400 });
  }

  try {
    const listing = await prisma.listing.create({
      data: {
        mlsNumber, status, listPrice, address, city, state, zip,
        bedrooms, bathrooms, squareFeet, lotSize, yearBuilt, propertyType,
        description, photos: photos ? JSON.stringify(photos) : null,
        virtualTourUrl, listingAgentId, sellerContactId,
        commissionBps: cleanBps(commissionBps) ?? 300, buyerConcessionBps: cleanBps(buyerConcessionBps) ?? 0,
        listDate: listDate ? new Date(listDate) : new Date(), workspaceId,
      },
    });
    return NextResponse.json(listing, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === 'P2002') {
      return NextResponse.json({ error: 'A listing with this MLS number already exists' }, { status: 409 });
    }
    throw err;
  }
}

function cleanBps(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 1000) return -1;
  return n;
}

export async function PATCH(request: NextRequest) {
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
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  for (const k of ['commissionBps', 'buyerConcessionBps'] as const) {
    if (k in data) {
      const c = cleanBps(data[k]);
      if (c === -1) return NextResponse.json({ error: `${k} must be between 0 and 1000 (basis points)` }, { status: 400 });
      data[k] = c;
    }
  }
  delete data.workspaceId;
  delete data.createdAt;
  const existing = await prisma.listing.findFirst({ where: { id, workspaceId: access.workspaceId } });
  if (!existing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
  const listing = await prisma.listing.update({ where: { id }, data });
  return NextResponse.json(listing);
}
