import type { ReactNode } from 'react';

export function Header({
  title,
  description,
  leading,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex min-h-16 flex-wrap items-center gap-4 py-3">
      {leading}
      <div className="min-w-[200px] flex-1">
        <h1 className="text-h1">{title}</h1>
        {description ? <p className="text-small text-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
