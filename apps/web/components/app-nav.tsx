'use client';

import {
  Building2,
  LayoutDashboard,
  Megaphone,
  MessagesSquare,
  RefreshCcw,
  Settings,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, use, type ReactNode } from 'react';
import { MobileNav, Sidebar, type NavItem, type SidebarProps } from '@desk/ui';

export type NavTarget =
  { kind: 'business'; slug: string; showConversations: boolean } | { kind: 'operator' };

function navItems(target: NavTarget, pathname: string): NavItem[] {
  const defs =
    target.kind === 'operator'
      ? [{ href: '/operator', label: 'Businesses', icon: Building2, exact: false }]
      : [
          {
            href: `/businesses/${target.slug}`,
            label: 'Dashboard',
            icon: LayoutDashboard,
            exact: true,
          },
          {
            href: `/businesses/${target.slug}/campaign`,
            label: 'Campaign',
            icon: Megaphone,
            exact: false,
          },
          ...(target.showConversations
            ? [
                {
                  href: `/businesses/${target.slug}/conversations`,
                  label: 'Conversations',
                  icon: MessagesSquare,
                  exact: false,
                },
              ]
            : []),
          {
            href: `/businesses/${target.slug}/clients`,
            label: 'Clients',
            icon: Users,
            exact: false,
          },
          {
            href: `/businesses/${target.slug}/settings`,
            label: 'Settings',
            icon: Settings,
            exact: false,
          },
        ];
  return defs.map(({ exact, ...item }) => ({
    ...item,
    active: exact ? pathname === item.href : pathname.startsWith(item.href),
  }));
}

const brand = (
  <>
    <span className="grid size-8 place-items-center rounded-sm bg-accent text-on-accent">
      <RefreshCcw aria-hidden className="size-4" />
    </span>
    <span className="hidden lg:inline [.rd-drawer_&]:inline">Reactivation Desk</span>
  </>
);

const NavProps = createContext<SidebarProps | null>(null);

export function AppNav({
  target,
  context,
  footer,
  children,
}: {
  target: NavTarget;
  context?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const props = { brand, context, footer, items: navItems(target, pathname), linkAs: Link };
  return (
    <NavProps value={props}>
      <Sidebar {...props} />
      {children}
    </NavProps>
  );
}

export function MobileMenu() {
  const props = use(NavProps);
  return props === null ? null : <MobileNav {...props} />;
}
