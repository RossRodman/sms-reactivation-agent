'use client';

import type { StaffWithSchedule } from '@desk/adapters';
import { Button, Card, Form, StatusBadge, TextField } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { createStaffAction, updateStaffAction } from './actions';
import { ScheduleEditor } from './schedule-editor';

function StaffFields({
  prefix,
  name,
  calendarId,
}: {
  prefix: string;
  name: string;
  calendarId: string;
}) {
  return (
    <>
      <TextField name="name" id={`${prefix}-name`} label="Name" defaultValue={name} required />
      <TextField
        name="googleCalendarId"
        id={`${prefix}-calendar`}
        label="Google Calendar ID"
        help="Share the calendar with the service account, then paste its ID."
        defaultValue={calendarId}
        className="font-mono"
        placeholder="…@group.calendar.google.com"
      />
    </>
  );
}

export function NewStaffForm({ slug }: { slug: string }) {
  const { pending, form } = useFormAction(createStaffAction.bind(null, slug));
  return (
    <Form {...form} className="grid gap-4 md:grid-cols-[1fr_2fr_auto] md:items-start">
      <StaffFields prefix="new-staff" name="" calendarId="" />
      <Button type="submit" intent="primary" loading={pending} className="md:mt-6">
        Add
      </Button>
    </Form>
  );
}

export function StaffCard({ slug, member }: { slug: string; member: StaffWithSchedule }) {
  const { pending, form } = useFormAction(updateStaffAction.bind(null, slug, member.id));
  const prefix = `staff-${String(member.id)}`;
  return (
    <Card className="grid gap-5" aria-labelledby={`${prefix}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`${prefix}-title`} className="text-h2">
          {member.name}
        </h3>
        <StatusBadge status={member.active ? 'staff.active' : 'staff.inactive'} />
      </div>
      <Form {...form} className="grid gap-4 md:grid-cols-[1fr_2fr] md:items-start">
        <StaffFields
          prefix={prefix}
          name={member.name}
          calendarId={member.googleCalendarId ?? ''}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
          <label className="flex items-center gap-2 text-small">
            <input
              type="checkbox"
              name="active"
              defaultChecked={member.active}
              className="size-4 accent-[var(--accent)]"
            />
            Active: clients can be booked with {member.name}
          </label>
          <Button type="submit" loading={pending}>
            Save details
          </Button>
        </div>
      </Form>
      <ScheduleEditor slug={slug} staffId={member.id} initial={member.shifts} />
    </Card>
  );
}
