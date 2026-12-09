import type { ReactNode } from 'react';
import { Header } from '@desk/ui';
import { MobileMenu } from './app-nav';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Header title={title} description={description} leading={<MobileMenu />} actions={actions} />
  );
}
