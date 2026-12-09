import { cn } from '../cn';
import { StatusBadge } from '../base/status-badge';
import type { StatusKey } from '../status-map';

export type ChatBubble = {
  id: number;
  direction: 'in' | 'out';
  body: string;
  time: string;
  status: StatusKey | null;
};

export type ChatEvent = { id: string; text: string };

export function ChatThread({
  bubbles,
  events = [],
}: {
  bubbles: readonly ChatBubble[];
  events?: readonly ChatEvent[];
}) {
  return (
    <ol aria-label="Messages" className="grid gap-3">
      {bubbles.map((bubble) => (
        <li
          key={bubble.id}
          className={cn('grid max-w-[80%] gap-1', bubble.direction === 'out' && 'justify-self-end')}
        >
          <p
            className={cn(
              'whitespace-pre-wrap rounded-lg px-3 py-2 text-body',
              bubble.direction === 'out' ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text',
            )}
          >
            {bubble.body}
          </p>
          <span
            className={cn(
              'flex flex-wrap items-center gap-2 text-caption text-text-muted',
              bubble.direction === 'out' && 'justify-end',
            )}
          >
            {bubble.time}
            {bubble.status === null ? null : <StatusBadge status={bubble.status} />}
          </span>
        </li>
      ))}
      {events.map((event) => (
        <li
          key={event.id}
          className="justify-self-center rounded-full bg-surface-2 px-3 py-1 text-caption text-text-muted"
        >
          {event.text}
        </li>
      ))}
    </ol>
  );
}
