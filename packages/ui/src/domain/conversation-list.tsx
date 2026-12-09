import type { ReactNode } from 'react';
import { StatusBadge } from '../base/status-badge';
import type { StatusKey } from '../status-map';
import type { LinkLike } from '../layout/sidebar';

export type ConversationListItem = {
  id: number;
  href: string;
  name: string;
  phone: ReactNode;
  status: StatusKey;
  preview: string;
  time: string;
};

export function ConversationList({
  items,
  linkAs: Link,
}: {
  items: readonly ConversationListItem[];
  linkAs: LinkLike;
}) {
  return (
    <ul className="grid divide-y divide-border">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            className="grid gap-1 px-1 py-3 no-underline hover:bg-surface-2 focus-visible:outline-2"
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-text">{item.name}</span>
              <StatusBadge status={item.status} />
            </span>
            <span className="truncate text-small text-text-muted">{item.preview}</span>
            <span className="flex gap-2 text-caption text-text-muted">
              <span className="font-mono">{item.phone}</span>
              <span>{item.time}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
