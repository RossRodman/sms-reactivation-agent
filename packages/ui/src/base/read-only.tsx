'use client';

import type { ReactNode } from 'react';
import { ReadOnlyContext } from '../hooks/use-read-only';

export function ReadOnly({ value, children }: { value: boolean; children: ReactNode }) {
  return <ReadOnlyContext value={value}>{children}</ReadOnlyContext>;
}
