'use client';

import { useRef } from 'react';
import { Button, Field, Form, Input, TextField } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { createOwnerAction } from '../actions';

function generatePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function OwnerForm({ slug }: { slug: string }) {
  const { pending, form } = useFormAction(createOwnerAction.bind(null, slug));
  const passwordRef = useRef<HTMLInputElement>(null);
  return (
    <Form {...form} className="grid gap-4 border-t border-border pt-4">
      <h3 className="text-h3">Add owner</h3>
      <TextField
        name="email"
        id="owner-email"
        label="Email"
        type="email"
        autoComplete="off"
        required
      />
      <Field
        name="password"
        id="owner-password"
        label="Temporary password"
        help="At least 12 characters. The owner changes it under Account. Ignored if the email already has an account."
      >
        {(control) => (
          <div className="flex gap-2">
            <Input
              {...control}
              ref={passwordRef}
              autoComplete="new-password"
              required
              className="font-mono"
            />
            <Button
              onClick={() => {
                if (passwordRef.current !== null) passwordRef.current.value = generatePassword();
              }}
            >
              Generate
            </Button>
          </div>
        )}
      </Field>
      <Button type="submit" intent="primary" loading={pending} className="justify-self-end">
        Create owner
      </Button>
    </Form>
  );
}
