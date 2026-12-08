'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { newBusinessSchema, newOwnerSchema, twilioSenderSchema } from '@desk/core';
import {
  AuthAdminError,
  addOwner,
  createBusiness,
  findBusinessBySlug,
  findUserIdByEmail,
  updateTwilioSender,
} from '@desk/adapters';
import { authorizeOperator } from '@/lib/auth';
import { fromDbError } from '@/lib/db-errors';
import { authAdmin, db } from '@/lib/db';
import { NOT_ALLOWED, fail, formText, invalid, ok, type ActionState } from '@/lib/action-state';

export async function createBusinessAction(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if ((await authorizeOperator()) === null) return NOT_ALLOWED;
  const parsed = newBusinessSchema.safeParse({
    slug: formText(formData, 'slug'),
    name: formText(formData, 'name'),
    timezone: formText(formData, 'timezone'),
  });
  if (!parsed.success) return invalid(parsed.error);
  try {
    await createBusiness(db(), parsed.data);
  } catch (error) {
    return fromDbError(error, { businesses_slug_key: 'This slug is already taken.' });
  }
  redirect(`/operator/${parsed.data.slug}`);
}

async function operatorBusiness(slug: string) {
  if ((await authorizeOperator()) === null) return null;
  return (await findBusinessBySlug(db(), slug)) ?? null;
}

export async function updateSenderAction(
  slug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const business = await operatorBusiness(slug);
  if (business === null) return NOT_ALLOWED;
  const parsed = twilioSenderSchema.safeParse({
    kind: formText(formData, 'kind'),
    fromNumber: formText(formData, 'fromNumber'),
    messagingServiceSid: formText(formData, 'messagingServiceSid'),
  });
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updateTwilioSender(db(), business.id, parsed.data);
  } catch (error) {
    return fromDbError(error, { unique: 'Another business already uses this sender.' });
  }
  revalidatePath(`/operator/${slug}`);
  return ok('Sender saved');
}

export async function createOwnerAction(
  slug: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const business = await operatorBusiness(slug);
  if (business === null) return NOT_ALLOWED;
  const parsed = newOwnerSchema.safeParse({
    email: formText(formData, 'email'),
    password: formText(formData, 'password'),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { email, password } = parsed.data;
  const existing = await findUserIdByEmail(db(), email);
  if (existing !== null) {
    await addOwner(db(), business.id, existing);
    revalidatePath(`/operator/${slug}`);
    return ok(`${email} already had an account and is now an owner`);
  }
  let userId: string;
  try {
    userId = await authAdmin().createUser(email, password);
  } catch (error) {
    if (error instanceof AuthAdminError) return fail(error.message);
    throw error;
  }
  try {
    await addOwner(db(), business.id, userId);
  } catch (error) {
    await authAdmin().deleteUser(userId);
    throw error;
  }
  revalidatePath(`/operator/${slug}`);
  return ok(`Owner ${email} created. Share the temporary password privately.`);
}
