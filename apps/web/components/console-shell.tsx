import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Business } from '@desk/adapters';
import { Alert, ReadOnly } from '@desk/ui';
import type { SessionViewer } from '@/lib/auth';
import { AppNav } from './app-nav';
import { UserCard } from './user-card';

function BusinessCard({ viewer, business }: { viewer: SessionViewer; business: Business }) {
  return (
    <div className="grid gap-1 rounded-md border border-border bg-surface px-3 py-2">
      <span className="text-overline text-text-muted uppercase">Business</span>
      <span className="truncate font-medium">{business.name}</span>
      {viewer.isOperator ? (
        <Link href="/operator" className="inline-flex items-center gap-1 text-small">
          <ArrowLeft aria-hidden className="size-3.5" />
          All businesses
        </Link>
      ) : null}
    </div>
  );
}

export function ConsoleShell({
  viewer,
  business,
  readOnly = false,
  children,
}: {
  viewer: SessionViewer;
  business?: Business;
  readOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <AppNav
        target={
          business === undefined
            ? { kind: 'operator' }
            : { kind: 'business', slug: business.slug, showConversations: !readOnly }
        }
        context={
          business === undefined ? null : <BusinessCard viewer={viewer} business={business} />
        }
        footer={<UserCard email={viewer.email} role={viewer.isOperator ? 'Operator' : 'Owner'} />}
      >
        <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-2 pb-10 sm:px-6 lg:pr-8 lg:pl-6">
          <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
            {readOnly ? (
              <Alert tone="info" title="Read-only view">
                Operators can look at this business but only its owner can change it.
              </Alert>
            ) : null}
            <ReadOnly value={readOnly}>{children}</ReadOnly>
          </div>
        </main>
      </AppNav>
    </div>
  );
}
