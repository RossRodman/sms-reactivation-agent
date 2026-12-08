'use client';

import { CircleAlert, RotateCcw } from 'lucide-react';
import { Button, EmptyState } from '@desk/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center p-6">
      <EmptyState
        icon={CircleAlert}
        title="Something went wrong"
        action={
          <Button icon={<RotateCcw aria-hidden className="size-4" />} onClick={reset}>
            Try again
          </Button>
        }
      >
        The last action did not finish. Try again, and if it keeps failing, contact the operator.
      </EmptyState>
    </main>
  );
}
