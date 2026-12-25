'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { checkLive } from '@/lib/liveCheck';
import { productLink } from '@/lib/shilavCatalog';
import type { Product, ProductVariant } from '@/lib/types';

/**
 * Re-checks price and stock against the store, then opens the real product page.
 * The tab is opened inside the click so browsers do not treat it as a pop-up.
 */
export function BuyButton({
  product,
  variant,
}: {
  product: Product;
  variant: ProductVariant | null;
}) {
  const [isChecking, setIsChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const buy = async () => {
    setProblem(null);
    setIsChecking(true);
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;

    const result = await checkLive(product, variant);
    setIsChecking(false);
    if (result.status === 'ok' && tab) {
      tab.location.href = productLink(product, variant);
      return;
    }
    tab?.close();
    setProblem(result.status === 'ok' ? 'הדפדפן חסם את פתיחת החלון.' : result.message);
  };

  return (
    <div>
      <button
        type="button"
        onClick={buy}
        disabled={isChecking}
        aria-label={`לרכישה באתר שילב: ${product.name}`}
        className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-brand px-2 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-70"
      >
        {isChecking ? 'בודקים מלאי…' : 'לרכישה באתר שילב'}
        {!isChecking && <ExternalLink className="size-3.5 shrink-0" aria-hidden />}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-xs leading-relaxed text-brand">
          {problem}{' '}
          <a
            href={productLink(product, variant)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold underline"
          >
            לעמוד המוצר
          </a>
        </p>
      )}
    </div>
  );
}
