import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Card, CardHeader } from '@desk/ui';
import { requireViewer } from '@/lib/auth';
import { PasswordForm } from './password-form';

export default async function AccountPage() {
  const viewer = await requireViewer();
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="grid w-full max-w-[440px] gap-4">
        <Link href="/" className="inline-flex items-center gap-1 text-small">
          <ArrowLeft aria-hidden className="size-4" />
          Back to the console
        </Link>
        <Card className="grid gap-5">
          <CardHeader title="Account" description={viewer.email} />
          <PasswordForm />
        </Card>
      </div>
    </main>
  );
}
