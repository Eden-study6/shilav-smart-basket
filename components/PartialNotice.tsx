'use client';

import { useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CATEGORY_LABELS, type ProductCategory } from '@/lib/types';

const MAX_NAMED = 3;

/** Part of the store did not answer: try again once by itself, then offer a button. */
export function PartialNotice({ failed }: { failed: ProductCategory[] }) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  const hasRetried = useRef(false);

  useEffect(() => {
    if (hasRetried.current) return;
    hasRetried.current = true;
    startRetry(() => router.refresh());
  }, [router]);

  const named = failed.slice(0, MAX_NAMED).map((category) => CATEGORY_LABELS[category]);
  const rest = failed.length - named.length;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-card bg-white px-5 py-3 text-sm ring-1 ring-line"
    >
      <p>
        {isRetrying
          ? 'חלק מהמוצרים עוד בדרך משילב, מנסים שוב…'
          : `הסל עוד לא שלם. לא הצלחנו לטעון משילב: ${named.join(', ')}${rest > 0 ? ` ועוד ${rest}` : ''}.`}
      </p>
      <button
        type="button"
        onClick={() => startRetry(() => router.refresh())}
        disabled={isRetrying}
        className="min-h-11 rounded-full px-5 font-bold text-brand ring-1 ring-inset ring-control transition-colors hover:bg-brand-tint disabled:opacity-60"
      >
        {isRetrying ? 'טוענים…' : 'נסו שוב'}
      </button>
    </div>
  );
}
