import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';
import { TONE_CLASSES, type Tone } from '../status-map';

export function KpiCard({
  label,
  value,
  foot,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: number;
  foot: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <section
      aria-label={`${label}: ${value.toLocaleString('en-US')}`}
      className="grid gap-2 rounded-lg border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-overline text-text-muted uppercase">{label}</span>
        <span
          className={cn(
            'grid size-8 place-items-center rounded-sm',
            tone === 'neutral'
              ? 'bg-surface-2 text-text-muted'
              : [TONE_CLASSES[tone].soft, TONE_CLASSES[tone].text],
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      <div className="text-kpi tabular-nums">{value.toLocaleString('en-US')}</div>
      <div className="text-small text-text-muted">{foot}</div>
    </section>
  );
}
