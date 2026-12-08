'use client';

import * as RadixToast from '@radix-ui/react-toast';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { cn } from '../cn';
import { ToastContext, type Notify, type ToastTone } from '../hooks/use-toast';

type ToastItem = { id: number; tone: ToastTone; title: string; description?: string | undefined };

let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const notify = useCallback<Notify>((tone, title, description) => {
    nextId += 1;
    const item = { id: nextId, tone, title, description };
    setItems((current) => [item, ...current].slice(0, 3));
  }, []);
  const dismiss = (id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };
  return (
    <ToastContext.Provider value={notify}>
      <RadixToast.Provider swipeDirection="right">
        {children}
        {items.map((item) => {
          const Icon = item.tone === 'success' ? CircleCheck : CircleAlert;
          return (
            <RadixToast.Root
              key={item.id}
              type={item.tone === 'danger' ? 'foreground' : 'background'}
              duration={item.tone === 'danger' ? Infinity : 5000}
              onOpenChange={(open) => {
                if (!open) dismiss(item.id);
              }}
              className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-start gap-3 rounded-md border border-border bg-surface p-3 shadow-overlay"
            >
              <span
                className={cn(
                  'grid size-8 place-items-center rounded-sm',
                  item.tone === 'success'
                    ? 'bg-success-soft text-success'
                    : 'bg-danger-soft text-danger',
                )}
              >
                <Icon aria-hidden className="size-4" />
              </span>
              <div className="grid gap-0.5">
                <RadixToast.Title className="text-h3">{item.title}</RadixToast.Title>
                {item.description ? (
                  <RadixToast.Description className="text-small text-text-muted">
                    {item.description}
                  </RadixToast.Description>
                ) : null}
              </div>
              <RadixToast.Close
                aria-label="Dismiss"
                className="grid size-8 place-items-center rounded-sm text-text-muted hover:bg-surface-3"
              >
                <X aria-hidden className="size-4" />
              </RadixToast.Close>
            </RadixToast.Root>
          );
        })}
        <RadixToast.Viewport className="fixed right-4 bottom-4 z-[60] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2 outline-none" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
