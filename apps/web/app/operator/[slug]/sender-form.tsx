'use client';

import { useState } from 'react';
import { Button, Form, TextField } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { updateSenderAction } from '../actions';

type Kind = 'none' | 'number' | 'service';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'none', label: 'Not set' },
  { value: 'number', label: 'Phone number' },
  { value: 'service', label: 'Messaging Service' },
];

export function SenderForm({
  slug,
  fromNumber,
  messagingServiceSid,
}: {
  slug: string;
  fromNumber: string | null;
  messagingServiceSid: string | null;
}) {
  const { pending, form } = useFormAction(updateSenderAction.bind(null, slug));
  const [kind, setKind] = useState<Kind>(
    fromNumber !== null ? 'number' : messagingServiceSid !== null ? 'service' : 'none',
  );
  return (
    <Form {...form} className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-small font-medium">Send from</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((option) => (
            <label
              key={option.value}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-sm border border-border-strong bg-surface px-3 text-small has-checked:bg-accent-soft"
            >
              <input
                type="radio"
                name="kind"
                value={option.value}
                checked={kind === option.value}
                onChange={() => {
                  setKind(option.value);
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === 'number' ? (
        <TextField
          name="fromNumber"
          label="Twilio phone number"
          help="E.164, e.g. +13125550100."
          defaultValue={fromNumber ?? ''}
          className="font-mono"
          required
        />
      ) : null}
      {kind === 'service' ? (
        <TextField
          name="messagingServiceSid"
          label="Messaging Service SID"
          help="Starts with MG."
          defaultValue={messagingServiceSid ?? ''}
          className="font-mono"
          required
        />
      ) : null}
      <Button type="submit" intent="primary" loading={pending} className="justify-self-end">
        Save sender
      </Button>
    </Form>
  );
}
