'use client';

import { RefreshCcw } from 'lucide-react';
import { useActionState } from 'react';
import { Button, TextField } from '@desk/ui';
import { IDLE } from '@/lib/action-state';
import { signIn } from '../auth-actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, IDLE);
  return (
    <form
      action={action}
      aria-labelledby="sign-in-title"
      className="flex w-full max-w-[400px] flex-col gap-5 rounded-xl border border-border bg-surface p-8 shadow-card sm:p-10"
    >
      <div className="grid gap-3">
        <span className="grid size-10 place-items-center rounded-sm bg-accent text-on-accent">
          <RefreshCcw aria-hidden className="size-5" />
        </span>
        <div>
          <h1 id="sign-in-title" className="text-h1">
            Sign in
          </h1>
          <p className="text-text-muted">Reactivation Desk console</p>
        </div>
      </div>
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="username"
        required
        disabled={pending}
        className="h-12"
        placeholder="you@yourbusiness.com"
      />
      <TextField
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        disabled={pending}
        error={state.status === 'error' ? state.message : null}
        className="h-12"
      />
      <Button type="submit" intent="primary" size="lg" loading={pending} className="w-full">
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
      <p className="text-center text-small text-text-muted">
        No account? Ask your Reactivation Desk operator to invite you.
      </p>
    </form>
  );
}
