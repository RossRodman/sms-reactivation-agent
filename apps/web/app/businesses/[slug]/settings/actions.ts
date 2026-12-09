'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { businessProfileSchema, staffMemberSchema, weeklyScheduleSchema } from '@desk/core';
import { createStaff, replaceSchedule, updateBusinessProfile, updateStaff } from '@desk/adapters';
import { authorizeBusinessEdit } from '@/lib/auth';
import { fromDbError } from '@/lib/db-errors';
import { db } from '@/lib/db';
import { NOT_ALLOWED, fail, formText, invalid, ok, type ActionState } from '@/lib/action-state';

const STAFF_ERRORS = {
  staff_business_id_name_key: 'Another staff member already has this name.',
  staff_google_calendar_id_key: 'This calendar is already linked to another staff member.',
};

const idSchema = z.coerce.number().int().positive();

export async function updateProfileAction(
  slug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return NOT_ALLOWED;
  const parsed = businessProfileSchema.safeParse({
    name: formText(formData, 'name'),
    timezone: formText(formData, 'timezone'),
    contactPhone: formText(formData, 'contactPhone'),
    slotMinutes: formText(formData, 'slotMinutes'),
  });
  if (!parsed.success) return invalid(parsed.error);
  await updateBusinessProfile(db(), access.business.id, parsed.data);
  revalidatePath(`/businesses/${slug}`, 'layout');
  return ok('Business details saved');
}

export async function createStaffAction(
  slug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return NOT_ALLOWED;
  const parsed = staffMemberSchema.safeParse({
    name: formText(formData, 'name'),
    googleCalendarId: formText(formData, 'googleCalendarId'),
  });
  if (!parsed.success) return invalid(parsed.error);
  try {
    await createStaff(db(), access.business.id, parsed.data);
  } catch (error) {
    return fromDbError(error, STAFF_ERRORS);
  }
  revalidatePath(`/businesses/${slug}/settings`);
  return ok(`${parsed.data.name} added`);
}

export async function updateStaffAction(
  slug: string,
  staffId: number,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return NOT_ALLOWED;
  const id = idSchema.safeParse(staffId);
  const parsed = staffMemberSchema.safeParse({
    name: formText(formData, 'name'),
    googleCalendarId: formText(formData, 'googleCalendarId'),
  });
  if (!id.success) return NOT_ALLOWED;
  if (!parsed.success) return invalid(parsed.error);
  let updated: boolean;
  try {
    updated = await updateStaff(db(), access.business.id, id.data, {
      ...parsed.data,
      active: formData.get('active') === 'on',
    });
  } catch (error) {
    return fromDbError(error, STAFF_ERRORS);
  }
  if (!updated) return NOT_ALLOWED;
  revalidatePath(`/businesses/${slug}/settings`);
  return ok(`${parsed.data.name} saved`);
}

const shiftsInputSchema = z.string().transform((value, ctx) => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Invalid schedule' });
    return z.NEVER;
  }
});

export async function saveScheduleAction(
  slug: string,
  staffId: number,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return NOT_ALLOWED;
  const id = idSchema.safeParse(staffId);
  if (!id.success) return NOT_ALLOWED;
  const parsed = shiftsInputSchema
    .pipe(weeklyScheduleSchema)
    .safeParse(formText(formData, 'shifts'));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid schedule');
  try {
    if (!(await replaceSchedule(db(), access.business.id, id.data, parsed.data)))
      return NOT_ALLOWED;
  } catch (error) {
    return fromDbError(error, {
      working_hours_no_overlap: 'Shifts on the same day must not overlap.',
    });
  }
  revalidatePath(`/businesses/${slug}/settings`);
  return ok('Schedule saved');
}
