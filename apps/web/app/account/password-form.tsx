'use client';

import { Button, Form, TextField } from '@desk/ui';
import { useFormAction } from '@/hooks/use-form-action';
import { changePassword } from '../auth-actions';

export function PasswordForm() {
  const { pending, form } = useFormAction(changePassword);
  return (
    <Form {...form} className="grid gap-4">
      <TextField
        name="password"
        label="New password"
        help="At least 12 characters."
        type="password"
        autoComplete="new-password"
        required
      />
      <TextField
        name="confirm"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        required
      />
      <Button type="submit" intent="primary" loading={pending} className="justify-self-end">
        Change password
      </Button>
    </Form>
  );
}
