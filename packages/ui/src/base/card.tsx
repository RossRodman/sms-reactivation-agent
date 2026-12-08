import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn('rounded-lg border border-border bg-surface p-5 shadow-card', className)}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  description,
  aside,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-0.5">
        <h2 id={id} className="text-h2">
          {title}
        </h2>
        {description ? <p className="text-small text-text-muted">{description}</p> : null}
      </div>
      {aside}
    </div>
  );
}
