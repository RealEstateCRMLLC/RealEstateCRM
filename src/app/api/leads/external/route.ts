import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { syncContactToVectorStore, syncLeadToVectorStore } from '@/lib/rag';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(req: Request) {
  try {
    // Public write surface hardening (2026-12-02): this endpoint creates leads
    // AND RAG vectors with no auth — unbounded bot traffic would flood the
    // pipeline and the vector store. Per-IP limit: generous for real visitors
    // (a site form is submitted once), hostile to scripted abuse.
    const ip = getClientIp(req);
    const rl = rateLimit({ limit: 10, windowMs: 60 * 60 * 1000, identifier: `leads-external:${ip}` });
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: 'Too many submissions. Please try again later.' },
        { status: 429, headers: { 'retry-after': String(rl.retryAfterSeconds) } },
      );
    }

    let parsed;
    try {
      parsed = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const { name, email, phone, notes, assignedAgentEmail, source } = parsed;

    if (!name || !email) {
      return NextResponse.json({ success: false, error: 'Name and email are required.' }, { status: 400 });
    }

    // Default workspace
    const workspace = await prisma.workspace.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!workspace) {
      return NextResponse.json({ success: false, error: 'No workspace found.' }, { status: 500 });
    }

    // Find the assigned agent by email only when explicitly provided
    const agent =
      typeof assignedAgentEmail === 'string' && assignedAgentEmail.trim()
        ? await prisma.user.findFirst({
            where: { email: assignedAgentEmail.trim() },
          })
        : null;

    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || '';

    // Create the Contact
    const contact = await prisma.contact.create({
      data: {
        firstName,
        lastName: lastName || null,
        email: email || null,
        phone: phone || null,
        workspaceId: workspace.id,
      },
    });

    // Create the Lead and assign to the agent (userId)
    const lead = await prisma.lead.create({
      data: {
        status: 'NEW',
        score: 70,
        source: source || 'Agent Website',
        type: 'BUYER',
        workspaceId: workspace.id,
        contactId: contact.id,
        userId: agent ? agent.id : null,
      },
    });

    // Log the message as a Note
    if (notes) {
      await prisma.activity.create({
        data: {
          type: 'NOTE',
          content: `Web Inquiry from Agent Site:\n"${notes}"`,
          workspaceId: workspace.id,
          userId: agent ? agent.id : null,
          leadId: lead.id,
        },
      });
    }

    // Sync to vector store
    await Promise.all([
      syncContactToVectorStore(contact),
      syncLeadToVectorStore(lead, contact),
    ]);

    return NextResponse.json({ success: true, leadId: lead.id });
  } catch (err: any) {
    console.error('Failed to register external lead:', err);
    // Never echo internal error details to an anonymous caller.
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
