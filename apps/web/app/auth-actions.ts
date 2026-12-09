'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServer } from '@/lib/supabase/server';
import { fail, formText, invalid, ok, type ActionState } from '@/lib/action-state';
import { getViewer } from '@/lib/auth';

const signInSchema = z.object({ email: z.email(), password: z.string().min(1).max(200) });

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formText(formData, 'email').trim(),
    password: formText(formData, 'password'),
  });
  if (!parsed.success) return fail('Email or password is incorrect.');
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error !== null) return fail('Email or password is incorrect.');
  redirect('/');
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect('/login');
}

const passwordSchema = z
  .object({
    password: z.string().min(12, 'Use at least 12 characters').max(72),
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    error: 'Passwords do not match',
    path: ['confirm'],
  });

export async function changePassword(_: ActionState, formData: FormData): Promise<ActionState> {
  if ((await getViewer()) === null) return fail('Sign in again to change your password.');
  const parsed = passwordSchema.safeParse({
    password: formText(formData, 'password'),
    confirm: formText(formData, 'confirm'),
  });
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error !== null) return fail(error.message);
  return ok('Password changed');
}
