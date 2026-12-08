'use client';

import { Menu, X } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '../base/button';
import { Drawer } from '../base/dialog';
import { Tooltip } from '../base/tooltip';
import { cn } from '../cn';

export type NavItem = { href: string; label: string; icon: LucideIcon; active: boolean };

export type LinkLike = ComponentType<{
  href: string;
  className?: string;
  children: ReactNode;
  'aria-current'?: 'page' | undefined;
  'aria-label'?: string;
  onClick?: () => void;
}>;

export type SidebarProps = {
  brand: ReactNode;
  context?: ReactNode;
  items: readonly NavItem[];
  footer: ReactNode;
  linkAs: LinkLike;
};

function NavList({
  items,
  linkAs: Link,
  rail,
  onNavigate,
}: Pick<SidebarProps, 'items' | 'linkAs'> & { rail: boolean; onNavigate?: () => void }) {
  return (
    <ul className="grid gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const link = (
          <Link
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            aria-label={item.label}
            {...(onNavigate === undefined ? {} : { onClick: onNavigate })}
            className={cn(
              'flex h-10 items-center gap-3 rounded-sm px-3 font-medium text-text-muted no-underline hover:bg-surface-3 hover:text-text',
              item.active && 'bg-surface text-accent-ink shadow-control',
              rail && 'justify-center px-0 lg:justify-start lg:px-3',
            )}
          >
            <Icon aria-hidden className="size-5 shrink-0" />
            <span className={cn('flex-1 truncate', rail && 'hidden lg:inline')}>{item.label}</span>
          </Link>
        );
        return (
          <li key={item.href}>
            {rail ? (
              <Tooltip content={item.label} side="right">
                {link}
              </Tooltip>
            ) : (
              link
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Sidebar({ brand, context, items, footer, linkAs }: SidebarProps) {
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 hidden h-screen w-[72px] shrink-0 flex-col gap-4 px-3 py-5 sm:flex lg:w-[248px]"
    >
      <div className="flex items-center gap-2.5 px-2 font-semibold lg:px-3">{brand}</div>
      {context ? <div className="hidden lg:block">{context}</div> : null}
      <NavList items={items} linkAs={linkAs} rail />
      <div className="mt-auto">{footer}</div>
    </nav>
  );
}

export function MobileNav({ brand, context, items, footer, linkAs }: SidebarProps) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger asChild>
        <Button size="icon" aria-label="Open menu" className="sm:hidden">
          <Menu aria-hidden className="size-4" />
        </Button>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Drawer.Content className="rd-drawer fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col gap-4 bg-bg px-3 py-5 shadow-overlay">
          <div className="flex items-center justify-between gap-2 px-3 font-semibold">
            <Drawer.Title className="flex items-center gap-2.5">{brand}</Drawer.Title>
            <Drawer.Close asChild>
              <Button size="icon" intent="ghost" aria-label="Close menu">
                <X aria-hidden className="size-4" />
              </Button>
            </Drawer.Close>
          </div>
          <Drawer.Description className="sr-only">Main navigation</Drawer.Description>
          {context}
          <nav aria-label="Main">
            <NavList
              items={items}
              linkAs={linkAs}
              rail={false}
              onNavigate={() => {
                setOpen(false);
              }}
            />
          </nav>
          <div className="mt-auto">{footer}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
