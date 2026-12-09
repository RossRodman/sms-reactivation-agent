'use client';

import { Button, Form, TextField } from '@desk/ui';
import { TimeZoneField } from '@/components/time-zone-field';
import { useFormAction } from '@/hooks/use-form-action';
import { createBusinessAction } from './actions';

export function CreateBusinessForm() {
  const { pending, form } = useFormAction(createBusinessAction);
  return (
    <Form {...form} className="grid gap-4">
      <TextField name="name" label="Name" required />
      <TextField
        name="slug"
        label="Slug"
        help="Lowercase words joined by hyphens, e.g. fade-studio. Cannot be changed later."
        required
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        className="font-mono"
      />
      <TimeZoneField
        defaultValue="America/Chicago"
        help="All schedules and send windows use this zone."
      />
      <Button type="submit" intent="primary" loading={pending} className="justify-self-end">
        Create business
      </Button>
    </Form>
  );
}
