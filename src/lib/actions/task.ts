'use server';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { requireWorkspaceAccess } from '@/lib/workspace-access';
import prisma from '@/lib/prisma';
import { taskSchema, taskActionSchema, taskUpdateSchema } from '@/lib/validations/task';
import { AppRole, isAtLeastRole } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';
import { isSnoozePreset, snoozeDueDate } from '@/lib/task-snooze';

// FormData.get() returns null for fields the form does not render
// (AddTaskModal has no dueTime input). Zod .optional() accepts
// undefined but NOT null, and zod v4 reports that as a bare
// "Invalid input" — which silently broke every task creation.
// Normalize all fields to string|undefined before validating.
const str = (v: FormDataEntryValue | null): string | undefined =>
  typeof v === 'string' ? v : undefined;

export async function addTaskAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);
  const workspaceId = access.workspaceId;

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions to add tasks.' };
  }

  const rawData = {
    title: str(formData.get('title')),
    description: str(formData.get('description')),
    status: formData.get('status') || 'TODO',
    workspaceId,
    dueDate: str(formData.get('dueDate')),
    dueTime: str(formData.get('dueTime')),
    assignedToId: str(formData.get('assignedToId')),
    triggerEmail: formData.get('triggerEmail') === 'true',
    triggerSMS: formData.get('triggerSMS') === 'true',
    triggerCall: formData.get('triggerCall') === 'true',
  };

  const leadId = formData.get('leadId') as string | null;

  if (rawData.workspaceId !== access.workspaceId) {
    return { error: 'Workspace access denied.' };
  }

  const validatedData = taskSchema.safeParse(rawData);

  if (!validatedData.success) {
    return { error: validatedData.error.issues[0].message };
  }

  const {
    title,
    description,
    status,
    dueDate,
    dueTime,
    assignedToId,
    triggerEmail,
    triggerSMS,
    triggerCall,
  } = validatedData.data;

  try {
    if (assignedToId) {
      const membership = await prisma.workspaceMember.findUnique({
        where: { userId_workspaceId: { userId: assignedToId, workspaceId } },
      });
      if (!membership) {
        return { error: 'Assigned user is not a member of this workspace.' };
      }
    }

    // Combine date + time into a single datetime
    let dueDateTime: Date | null = null;
    if (dueDate) {
      dueDateTime = dueTime
        ? new Date(`${dueDate}T${dueTime}:00`)
        : new Date(`${dueDate}T00:00:00`);
    }

    await prisma.task.create({
      data: {
        title,
        description: description || null,
        status,
        workspaceId,
        dueDate: dueDateTime,
        assignedToId: assignedToId || null,
        leadId: leadId || null,
        triggerEmail: triggerEmail || false,
        triggerSMS: triggerSMS || false,
        triggerCall: triggerCall || false,
      },
    });

    if (assignedToId && (triggerEmail || triggerSMS || triggerCall)) {
      const assigneeUser = await prisma.user.findUnique({ where: { id: assignedToId } });
      const triggerList = [
        triggerEmail ? 'Email' : null,
        triggerSMS ? 'Text/SMS' : null,
        triggerCall ? 'Call Task Phone Alert' : null,
      ]
        .filter(Boolean)
        .join(', ');

      await prisma.activity.create({
        data: {
          type: 'SYSTEM',
          content: `Task alerts triggered & sent to user ${assigneeUser?.name || assigneeUser?.email || assignedToId} via: ${triggerList}`,
          workspaceId,
          userId: access.userId,
          leadId: leadId || null,
        },
      });
    }

    revalidatePath('/dashboard/tasks');
    if (leadId) {
      revalidatePath(`/dashboard/leads/${leadId}`);
      revalidatePath('/dashboard/leads');
    }
  } catch (error) {
    console.error('Failed to add task:', error);
    return { error: 'An unexpected error occurred while saving.' };
  }
}

export async function updateTaskAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);
  const workspaceId = access.workspaceId;

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions to update tasks.' };
  }

  const rawData = {
    taskId: str(formData.get('taskId')),
    title: str(formData.get('title')),
    description: str(formData.get('description')),
    status: formData.get('status') || 'TODO',
    dueDate: str(formData.get('dueDate')),
    dueTime: str(formData.get('dueTime')),
    leadId: formData.get('leadId'),
  };

  const validatedData = taskUpdateSchema.safeParse(rawData);

  if (!validatedData.success) {
    return { error: validatedData.error.issues[0].message };
  }

  const { taskId, title, description, status, dueDate, dueTime, leadId } = validatedData.data;

  try {
    // Combine date + time into a single datetime
    let dueDateTime: Date | null = null;
    if (dueDate) {
      dueDateTime = dueTime
        ? new Date(`${dueDate}T${dueTime}:00`)
        : new Date(`${dueDate}T00:00:00`);
    }

    await prisma.task.updateMany({
      where: { id: taskId, workspaceId },
      data: {
        title,
        description: description || null,
        status,
        dueDate: dueDateTime,
      },
    });

    revalidatePath('/dashboard/tasks');
    if (leadId) {
      revalidatePath(`/dashboard/leads/${leadId}`);
    }
    return { success: true };
  } catch (error) {
    console.error('Failed to update task:', error);
    return { error: 'An unexpected error occurred.' };
  }
}

export async function deleteTaskAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions.' };
  }

  const rawData = {
    taskId: formData.get('taskId'),
    leadId: formData.get('leadId'),
  };

  const validatedData = taskActionSchema.safeParse(rawData);

  if (!validatedData.success) {
    return { error: validatedData.error.issues[0].message };
  }

  const { taskId, leadId } = validatedData.data;

  try {
    await prisma.task.deleteMany({
      where: { id: taskId, workspaceId: access.workspaceId },
    });

    if (leadId) revalidatePath(`/dashboard/leads/${leadId}`);
    revalidatePath('/dashboard/tasks');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete task:', error);
    return { error: 'An unexpected error occurred.' };
  }
}

/**
 * Form-action adapter (v0.67.89) — WHY THIS EXISTS: React 19's <form action> prop is
 * void-returning, so the tasks page previously wrapped this action in an inline async
 * arrow. INLINE ARROWS ARE NOT COMPILED INTO SERVER-ACTION REFERENCES in this Next 16
 * setup: the RSC serializer hits the raw closure and dies at the client boundary with
 * "Functions cannot be passed directly to Client Components" (digest 1789005304 — the
 * production RSC render error behind the /dashboard/tasks audit finding, fired on every
 * render). A MODULE-LEVEL function in a 'use server' module serializes as a proper
 * server-action reference and works from both <form action> and client onClick handlers.
 * The result is intentionally discarded on the form path (matches the old inline
 * wrapper's behavior; the page revalidates and shows the toggled state).
 */
export async function toggleTaskStatusFormAction(formData: FormData): Promise<void> {
  await toggleTaskStatusAction(formData);
}

export async function toggleTaskStatusAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions.' };
  }

  const rawData = {
    taskId: formData.get('taskId'),
    leadId: formData.get('leadId'),
  };

  const validatedData = taskActionSchema.safeParse(rawData);

  if (!validatedData.success) {
    return { error: validatedData.error.issues[0].message };
  }

  const { taskId, leadId } = validatedData.data;

  try {
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspaceId: access.workspaceId },
      select: { status: true },
    });

    if (!task) return { error: 'Task not found.' };

    const newStatus = task.status === 'DONE' ? 'TODO' : 'DONE';

    await prisma.task.update({
      where: { id: taskId },
      data: { status: newStatus },
    });

    if (leadId) revalidatePath(`/dashboard/leads/${leadId}`);
    revalidatePath('/dashboard/tasks');
    return { success: true, status: newStatus };
  } catch (error) {
    console.error('Failed to toggle task:', error);
    return { error: 'An unexpected error occurred.' };
  }
}
// Snooze a task (parity element: complete/snooze). Module-level FORM wrapper
// per the v0.67.89 lesson documented above toggleTaskStatusFormAction.
export async function snoozeTaskFormAction(formData: FormData): Promise<void> {
  await snoozeTaskAction(formData);
}

export async function snoozeTaskAction(formData: FormData) {
  const session = await getServerSession(authOptions);
  const access = await requireWorkspaceAccess(session);

  if (!isAtLeastRole(access.workspaceRole, AppRole.REALTOR_AGENT)) {
    return { error: 'Insufficient permissions.' };
  }

  const taskId = formData.get('taskId');
  const preset = formData.get('preset');
  if (typeof taskId !== 'string' || !taskId) return { error: 'Missing task.' };
  if (typeof preset !== 'string' || !isSnoozePreset(preset)) return { error: 'Unknown snooze option.' };

  try {
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspaceId: access.workspaceId },
    });
    if (!task) return { error: 'Task not found.' };

    await prisma.task.update({
      where: { id: taskId },
      data: { dueDate: snoozeDueDate(preset, new Date()) },
    });
    revalidatePath('/dashboard/tasks');
    return { success: true };
  } catch (error) {
    console.error('Failed to snooze task:', error);
    return { error: 'Failed to snooze task.' };
  }
}
