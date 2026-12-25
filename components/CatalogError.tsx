'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CloudOff } from 'lucide-react';

/** Shown instead of products when the store cannot be read. Never a stand-in catalog. */
export function CatalogError({ message }: { message: string }) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  return (
    <main className="mx-auto grid min-h-[70vh] w-full max-w-xl place-items-center px-4 text-center">
      <div role="alert">
        <CloudOff className="mx-auto size-10 text-brand" aria-hidden />
        <h1 className="mt-4 text-xl font-bold">אין כרגע גישה למוצרים</h1>
        <p className="mt-2 text-base text-ink-muted">{message}</p>
        <button
          type="button"
          onClick={() => startRetry(() => router.refresh())}
          disabled={isRetrying}
          className="mt-6 rounded-full bg-brand px-8 py-3 text-base font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
        >
          {isRetrying ? 'מנסים שוב…' : 'נסו שוב'}
        </button>
      </div>
    </main>
  );
}
