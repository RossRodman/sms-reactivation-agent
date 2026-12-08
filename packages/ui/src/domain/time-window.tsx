'use client';

import * as Slider from '@radix-ui/react-slider';
import { FieldError } from '../base/field';
import { useFieldError } from '../hooks/use-field-error';
import { useReadOnly } from '../hooks/use-read-only';

const STEP = 15;
const MAX = 23 * 60 + 45;

const toMinutes = (hhmm: string) => {
  const [hours = 0, minutes = 0] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

const toHhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export type TimeWindowProps = {
  fromName: string;
  untilName: string;
  from: string;
  until: string;
  timeZone: string;
  nowMinutes: number;
  onChange: (from: string, until: string) => void;
};

export function TimeWindow({
  fromName,
  untilName,
  from,
  until,
  timeZone,
  nowMinutes,
  onChange,
}: TimeWindowProps) {
  const untilError = useFieldError(untilName);
  const fromError = useFieldError(fromName);
  const readOnly = useReadOnly();
  const error = untilError ?? fromError;
  const errorId = `${untilName}-error`;
  const describedBy = error === null ? undefined : errorId;
  const start = toMinutes(from);
  const end = toMinutes(until);
  const thumb =
    'block h-7 w-3.5 rounded-[7px] border border-border-strong bg-surface shadow-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
  return (
    <div role="group" aria-labelledby={`${untilName}-label`} className="grid gap-2">
      <input type="hidden" name={fromName} value={from} />
      <input type="hidden" name={untilName} value={until} />
      <div className="flex flex-wrap justify-between gap-2">
        <span id={`${untilName}-label`} className="text-small font-medium">
          Send window
        </span>
        <span className="font-mono text-mono text-text-muted">
          {from} – {until} · {timeZone}
        </span>
      </div>
      <div className="relative">
        <Slider.Root
          value={[start, end]}
          min={0}
          max={MAX}
          step={STEP}
          minStepsBetweenThumbs={1}
          disabled={readOnly}
          onValueChange={([nextStart = start, nextEnd = end]) => {
            onChange(toHhmm(nextStart), toHhmm(nextEnd));
          }}
          className="relative flex h-10 touch-none items-center rounded-sm bg-surface-2 px-2 shadow-[var(--shadow-inset)] select-none"
        >
          <Slider.Track className="relative h-8 grow">
            <Slider.Range className="absolute h-full rounded-[8px] border border-accent bg-accent-soft" />
          </Slider.Track>
          <Slider.Thumb
            aria-label={`Start ${from}`}
            aria-valuetext={from}
            aria-describedby={describedBy}
            className={thumb}
          />
          <Slider.Thumb
            aria-label={`End ${until}`}
            aria-valuetext={until}
            aria-invalid={error !== null}
            aria-describedby={describedBy}
            className={thumb}
          />
        </Slider.Root>
        <div
          title={`Now ${toHhmm(nowMinutes)} (${timeZone})`}
          aria-hidden
          className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 bg-text"
          style={{ left: `calc(8px + (100% - 16px) * ${String(Math.min(nowMinutes, MAX) / MAX)})` }}
        />
      </div>
      <div className="flex justify-between text-caption text-text-muted tabular-nums">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:45</span>
      </div>
      {error === null ? null : <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
