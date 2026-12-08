import { LogOut, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@desk/ui';
import { signOut } from '@/app/auth-actions';

export function UserCard({ email, role }: { email: string; role: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-surface p-2 lg:p-3 [.rd-drawer_&]:p-3">
      <div className="hidden min-w-0 flex-1 lg:block [.rd-drawer_&]:block">
        <div className="truncate text-small font-medium" title={email}>
          {email}
        </div>
        <div className="text-caption text-text-muted">{role}</div>
      </div>
      <div className="flex flex-col gap-1 lg:flex-row [.rd-drawer_&]:flex-row">
        <Link
          href="/account"
          aria-label="Account"
          title="Account"
          className="grid size-8 place-items-center rounded-sm text-text hover:bg-surface-3"
        >
          <KeyRound aria-hidden className="size-4" />
        </Link>
        <form action={signOut}>
          <Button
            type="submit"
            intent="ghost"
            size="sm"
            aria-label="Sign out"
            title="Sign out"
            className="px-2"
          >
            <LogOut aria-hidden className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
