import { redirect } from 'next/navigation';
import { LogOut, ShieldOff } from 'lucide-react';
import { homeBusinessId } from '@desk/core';
import { listBusinesses } from '@desk/adapters';
import { Button, EmptyState } from '@desk/ui';
import { requireViewer } from '@/lib/auth';
import { db } from '@/lib/db';
import { signOut } from './auth-actions';

export default async function Home() {
  const viewer = await requireViewer();
  if (viewer.isOperator) redirect('/operator');
  const businessId = homeBusinessId(viewer);
  if (businessId !== null) {
    const [business] = await listBusinesses(db(), [businessId]);
    if (business !== undefined) redirect(`/businesses/${business.slug}`);
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <EmptyState
        icon={ShieldOff}
        title="No business is linked to this account"
        action={
          <form action={signOut}>
            <Button type="submit" icon={<LogOut aria-hidden className="size-4" />}>
              Sign out
            </Button>
          </form>
        }
      >
        Ask the Reactivation Desk operator to add {viewer.email} as an owner of your business.
      </EmptyState>
    </main>
  );
}
