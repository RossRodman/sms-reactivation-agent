'use client';

import { CircleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../cn';
import { FormErrors, useFieldError, type FieldErrors } from '../hooks/use-field-error';
import { useReadOnly } from '../hooks/use-read-only';

const control =
  'w-full rounded-sm border border-border-strong bg-surface-2 px-3 text-body text-text shadow-[var(--shadow-inset)] placeholder:text-text-subtle hover:border-text-muted disabled:cursor-not-allowed disabled:bg-surface-3 disabled:text-text-subtle aria-[invalid=true]:border-danger';

export function Form({
  errors,
  children,
  ...props
}: ComponentProps<'form'> & { errors?: FieldErrors }) {
  const readOnly = useReadOnly();
  return (
    <FormErrors value={errors ?? (() => undefined)}>
      <form {...props}>
        <fieldset disabled={readOnly} className="contents">
          {children}
        </fieldset>
      </form>
    </FormErrors>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-small text-danger">
      <CircleAlert aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, 'h-10', className)} {...props} />;
}

export type ControlProps = {
  id: string;
  name: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

export type FieldProps = {
  name: string;
  id?: string | undefined;
  label: ReactNode;
  help?: ReactNode;
  error?: string | null | undefined;
  className?: string | undefined;
  children: (control: ControlProps) => ReactNode;
};

export function Field({ name, id = name, label, help, error, className, children }: FieldProps) {
  const fromForm = useFieldError(name);
  const message = error ?? fromForm;
  const hint = message === null && help !== undefined;
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-small font-medium text-text">
        {label}
      </label>
      {children({
        id,
        name,
        'aria-invalid': message !== null,
        'aria-describedby': message !== null ? `${id}-error` : hint ? `${id}-help` : undefined,
      })}
      {message !== null ? (
        <FieldError id={`${id}-error`}>{message}</FieldError>
      ) : hint ? (
        <p id={`${id}-help`} className="text-small text-text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}

export type TextFieldProps = Omit<FieldProps, 'children' | 'className'> &
  Omit<ComponentProps<'input'>, 'id' | 'name' | 'aria-invalid' | 'aria-describedby'> & {
    fieldClassName?: string | undefined;
  };

export function TextField({
  name,
  id,
  label,
  help,
  error,
  fieldClassName,
  ...input
}: TextFieldProps) {
  return (
    <Field name={name} id={id} label={label} help={help} error={error} className={fieldClassName}>
      {(controlProps) => <Input {...input} {...controlProps} />}
    </Field>
  );
}
