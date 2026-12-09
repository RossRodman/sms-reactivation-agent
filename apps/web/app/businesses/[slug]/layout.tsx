import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/console-shell';
import { requireBusiness } from '@/lib/auth';

export default async function BusinessLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { viewer, business, canEdit } = await requireBusiness(slug);
  return (
    <ConsoleShell viewer={viewer} business={business} readOnly={!canEdit}>
      {children}
    </ConsoleShell>
  );
}
