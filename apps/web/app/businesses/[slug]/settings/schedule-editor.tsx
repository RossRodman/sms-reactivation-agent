'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Shift } from '@desk/core';
import { Button, Form, Input } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { saveScheduleAction } from './actions';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function ScheduleEditor({
  slug,
  staffId,
  initial,
}: {
  slug: string;
  staffId: number;
  initial: readonly Shift[];
}) {
  const { pending, form } = useFormAction(saveScheduleAction.bind(null, slug, staffId));
  const [shifts, setShifts] = useState<Shift[]>([...initial]);
  const update = (index: number, patch: Partial<Shift>) => {
    setShifts((current) =>
      current.map((shift, i) => (i === index ? { ...shift, ...patch } : shift)),
    );
  };
  return (
    <Form {...form} className="grid gap-3 border-t border-border pt-4">
      <input type="hidden" name="shifts" value={JSON.stringify(shifts)} />
      <h4 className="text-h3">Weekly hours</h4>
      {DAYS.map((day, dayIndex) => {
        const weekday = dayIndex + 1;
        const rows = shifts
          .map((shift, index) => ({ shift, index }))
          .filter(({ shift }) => shift.weekday === weekday);
        return (
          <div key={day} className="grid grid-cols-[48px_1fr] items-start gap-3">
            <span className="pt-2.5 text-small font-medium">{day}</span>
            <div className="flex flex-wrap items-center gap-2">
              {rows.length === 0 ? (
                <span className="pt-0.5 text-small text-text-muted">Off</span>
              ) : null}
              {rows.map(({ shift, index }) => (
                <span key={index} className="flex items-center gap-1 rounded-sm bg-surface-2 p-1">
                  <Input
                    type="time"
                    step={900}
                    value={shift.from}
                    aria-label={`${day} shift start`}
                    className="h-8 w-[136px]"
                    onChange={(event) => {
                      update(index, { from: event.target.value });
                    }}
                  />
                  <span aria-hidden>–</span>
                  <Input
                    type="time"
                    step={900}
                    value={shift.until}
                    aria-label={`${day} shift end`}
                    className="h-8 w-[136px]"
                    onChange={(event) => {
                      update(index, { until: event.target.value });
                    }}
                  />
                  <Button
                    size="sm"
                    intent="ghost"
                    aria-label={`Remove ${day} ${shift.from} shift`}
                    className="px-2"
                    onClick={() => {
                      setShifts((current) => current.filter((_, i) => i !== index));
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </span>
              ))}
              <Button
                size="sm"
                intent="ghost"
                aria-label={`Add a ${day} shift`}
                icon={<Plus aria-hidden className="size-4" />}
                onClick={() => {
                  setShifts((current) => [...current, { weekday, from: '10:00', until: '19:00' }]);
                }}
              >
                Add
              </Button>
            </div>
          </div>
        );
      })}
      <Button type="submit" loading={pending} className="justify-self-end">
        Save hours
      </Button>
    </Form>
  );
}
