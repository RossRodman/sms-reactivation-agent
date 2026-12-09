'use client';

import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'danger';
export type Notify = (tone: ToastTone, title: string, description?: string) => void;

export const ToastContext = createContext<Notify>(() => undefined);

export function useToast(): Notify {
  return useContext(ToastContext);
}
