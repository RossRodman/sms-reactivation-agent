import { CircleAlert, Info, TriangleAlert, CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';
import { TONE_CLASSES } from '../status-map';

const ICONS = { info: Info, warning: TriangleAlert, danger: CircleAlert, success: CircleCheck };

export type AlertProps = {
  tone: keyof typeof ICONS;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function Alert({ tone, title, children, action, className }: AlertProps) {
  const Icon = ICONS[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-3 rounded-md px-4 py-3 text-small text-text',
        TONE_CLASSES[tone].soft,
        className,
      )}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-4', TONE_CLASSES[tone].text)} />
      <div className="grid gap-0.5">
        {title ? <div className="text-h3">{title}</div> : null}
        {children}
      </div>
      {action ?? <span />}
    </div>
  );
}
