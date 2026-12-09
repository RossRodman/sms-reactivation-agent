'use client';

import { createContext, use } from 'react';

export type FieldErrors = (name: string) => string | null | undefined;

export const FormErrors = createContext<FieldErrors>(() => undefined);

export function useFieldError(name: string): string | null {
  return use(FormErrors)(name) ?? null;
}
