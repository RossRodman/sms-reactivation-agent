import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { canAccessBusiness, canEditBusiness, canManageBusinesses, type Viewer } from '@desk/core';
import { findBusinessBySlug, loadViewer, type Business } from '@desk/adapters';
import { db } from './db';
import { createSupabaseServer } from './supabase/server';

export type SessionViewer = Viewer & { email: string };

export const getViewer = cache(async (): Promise<SessionViewer | null> => {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (error !== null || typeof userId !== 'string') return null;
  const viewer = await loadViewer(db(), userId);
  const email = data?.claims.email;
  return { ...viewer, email: typeof email === 'string' ? email : '' };
});

export async function requireViewer(): Promise<SessionViewer> {
  const viewer = await getViewer();
  if (viewer === null) redirect('/login');
  return viewer;
}

export async function requireOperator(): Promise<SessionViewer> {
  const viewer = await requireViewer();
  if (!canManageBusinesses(viewer)) notFound();
  return viewer;
}

const businessBySlug = cache((slug: string) => findBusinessBySlug(db(), slug));

type BusinessAccess = { viewer: SessionViewer; business: Business; canEdit: boolean };

async function authorizeBusiness(slug: string): Promise<BusinessAccess | null> {
  const viewer = await getViewer();
  if (viewer === null) return null;
  const business = await businessBySlug(slug);
  if (business === undefined || !canAccessBusiness(viewer, business.id)) return null;
  return { viewer, business, canEdit: canEditBusiness(viewer, business.id) };
}

export async function authorizeBusinessEdit(
  slug: string,
): Promise<{ viewer: SessionViewer; business: Business } | null> {
  const access = await authorizeBusiness(slug);
  return access?.canEdit === true ? access : null;
}

export async function requireBusiness(slug: string): Promise<BusinessAccess> {
  await requireViewer();
  const access = await authorizeBusiness(slug);
  if (access === null) notFound();
  return access;
}

export async function authorizeOperator(): Promise<SessionViewer | null> {
  const viewer = await getViewer();
  return viewer !== null && canManageBusinesses(viewer) ? viewer : null;
}
