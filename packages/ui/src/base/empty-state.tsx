import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid justify-items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-sm bg-surface-2 text-text-muted">
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="text-h3">{title}</div>
      {children ? <p className="max-w-md text-small text-text-muted">{children}</p> : null}
      {action}
    </div>
  );
}
