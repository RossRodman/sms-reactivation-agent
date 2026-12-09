'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { Button } from './button';

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  confirmLabel: string;
  intent?: 'primary' | 'danger';
  pending?: boolean;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  intent = 'primary',
  pending = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <RadixDialog.Content className="fixed top-1/2 left-1/2 z-40 grid w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-lg border border-border bg-surface p-6 shadow-overlay">
          <RadixDialog.Title className="text-h2">{title}</RadixDialog.Title>
          <RadixDialog.Description asChild>
            <div className="grid gap-2 text-body text-text-muted">{children}</div>
          </RadixDialog.Description>
          <div className="flex flex-wrap justify-end gap-2">
            <RadixDialog.Close asChild>
              <Button intent="ghost">Cancel</Button>
            </RadixDialog.Close>
            <Button intent={intent} loading={pending} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export const Drawer = RadixDialog;
