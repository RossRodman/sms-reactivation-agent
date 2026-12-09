import { cn } from '../cn';

export type FunnelStep = { label: string; value: number; ofLabel?: string };

const BAR_COLORS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4'];

function percent(value: number, base: number): string {
  if (base === 0) return '0.0%';
  return `${((value / base) * 100).toFixed(1)}%`;
}

export function Funnel({ steps }: { steps: readonly FunnelStep[] }) {
  const top = steps[0]?.value ?? 0;
  return (
    <ul className="grid gap-4">
      {steps.map((step, index) => {
        const previous = index === 0 ? undefined : steps[index - 1];
        const conversion =
          previous === undefined
            ? null
            : `${percent(step.value, previous.value)} of ${step.ofLabel ?? previous.label.toLowerCase()}`;
        const width = top === 0 ? 0 : Math.max((step.value / top) * 100, step.value > 0 ? 1 : 0);
        const color = index === steps.length - 1 ? 'bg-chart-4' : BAR_COLORS[index];
        return (
          <li
            key={step.label}
            aria-label={`${step.label} ${step.value.toLocaleString('en-US')}${conversion ? `, ${conversion}` : ''}`}
            className="grid gap-1.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-small">
              <span className="font-medium">{step.label}</span>
              <span className="text-text-muted tabular-nums">
                <b className="text-text">{step.value.toLocaleString('en-US')}</b>
                {conversion ? ` · ${conversion}` : null}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-surface-2 shadow-[var(--shadow-inset)]">
              <div
                className={cn('h-full min-w-0 rounded-full', color)}
                style={{ width: `${String(width)}%`, minWidth: step.value > 0 ? 4 : 0 }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
