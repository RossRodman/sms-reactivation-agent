import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/console-shell';
import { requireOperator } from '@/lib/auth';

export default async function OperatorLayout({ children }: { children: ReactNode }) {
  const viewer = await requireOperator();
  return <ConsoleShell viewer={viewer}>{children}</ConsoleShell>;
}
