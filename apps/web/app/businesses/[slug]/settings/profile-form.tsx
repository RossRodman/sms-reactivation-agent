'use client';

import { Button, Form, TextField } from '@desk/ui';
import { TimeZoneField } from '@/components/time-zone-field';
import { useFormAction } from '@/hooks/use-form-action';
import { updateProfileAction } from './actions';

export function ProfileForm({
  slug,
  name,
  timezone,
  contactPhone,
  slotMinutes,
}: {
  slug: string;
  name: string;
  timezone: string;
  contactPhone: string;
  slotMinutes: number;
}) {
  const { pending, form } = useFormAction(updateProfileAction.bind(null, slug));
  return (
    <Form {...form} className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <TextField name="name" id="business-name" label="Name" defaultValue={name} required />
        <TimeZoneField id="business-timezone" defaultValue={timezone} />
        <TextField
          name="contactPhone"
          id="contact-phone"
          label="Contact phone"
          help="International format, e.g. +13125550100."
          type="tel"
          defaultValue={contactPhone}
          className="font-mono"
        />
        <TextField
          name="slotMinutes"
          id="slot-minutes"
          label="Appointment length, min"
          help="Every booking takes this long (5–480)."
          type="number"
          min={5}
          max={480}
          defaultValue={slotMinutes}
          required
        />
      </div>
      <Button type="submit" intent="primary" loading={pending} className="justify-self-end">
        Save details
      </Button>
    </Form>
  );
}
