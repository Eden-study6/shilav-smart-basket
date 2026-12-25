'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { FetchedAt } from '@/components/FetchedAt';
import { CATEGORIES, variantForSize } from '@/lib/shilavCatalog';
import { getSizeBand } from '@/lib/engine';
import {
  CATEGORY_LABELS,
  SIZE_ORDER,
  type Product,
  type ProductCategory,
  type ProductPage,
  type SizeCode,
} from '@/lib/types';
import { cn } from '@/lib/utils';

interface Request {
  category: ProductCategory;
  size: SizeCode | '';
  query: string;
  page: number;
  /** Bumped to repeat an identical request after a failure. */
  attempt: number;
}

interface Loaded {
  /** The request this answers, so stale answers read as "still loading". */
  request: Request;
  products: Product[];
  page: ProductPage | null;
  error: string | null;
}

/** Browse the live store catalog, one page at a time. */
export function CatalogView() {
  const [request, setRequest] = useState<Request>({
    category: 'bodysuit',
    size: '',
    query: '',
    page: 1,
    attempt: 0,
  });
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      category: request.category,
      page: String(request.page),
    });
    if (request.size) params.set('size', request.size);
    if (request.query) params.set('q', request.query);

    const load = async () => {
      let page: ProductPage | null = null;
      let error: string | null = null;
      try {
        const response = await fetch(`/api/products?${params}`, { signal: controller.signal });
        const body = (await response.json()) as ProductPage & { message?: string };
        if (response.ok) page = body;
        else error = body.message ?? 'הטעינה נכשלה.';
      } catch {
        error = 'הטעינה נכשלה. בדקו את החיבור לאינטרנט.';
      }
      if (controller.signal.aborted) return;
      setLoaded((previous) => {
        const kept = request.page > 1 ? (previous?.products ?? []) : [];
        const known = new Set(kept.map((product) => product.id));
        const added = (page?.products ?? []).filter((product) => !known.has(product.id));
        return { request, page: page ?? null, error, products: [...kept, ...added] };
      });
    };
    void load();
    return () => controller.abort();
  }, [request]);

  const isLoading = loaded?.request !== request;
  const isAppending = isLoading && request.page > 1;
  const products = isLoading && !isAppending ? [] : (loaded?.products ?? []);
  const page = isLoading ? null : loaded.page;
  const error = isLoading ? null : loaded.error;

  const change = (changes: Partial<Request>) =>
    setRequest((current) => ({ ...current, page: 1, ...changes }));

  return (
    <div>
      <h1 className="text-2xl font-bold">כל המוצרים</h1>

      <div className="mt-4 flex gap-1 overflow-x-auto pb-2" role="group" aria-label="קטגוריות">
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={request.category === category}
            onClick={() => change({ category })}
            className={cn(
              'min-h-11 shrink-0 border px-3.5 text-sm transition-colors',
              request.category === category
                ? 'border-brand bg-brand font-bold text-white'
                : 'border-line hover:border-brand hover:text-brand',
            )}
          >
            {CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_16rem]">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            change({ query: draft.trim() });
          }}
          className="flex"
        >
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="חיפוש בקטגוריה"
            placeholder="חיפוש בקטגוריה"
            className="min-h-11 min-w-0 flex-1 border border-control px-3 text-base"
          />
          <button
            type="submit"
            aria-label="חיפוש"
            className="grid w-12 place-items-center bg-brand text-white hover:bg-brand-dark"
          >
            <Search className="size-5" aria-hidden />
          </button>
        </form>
        <select
          value={request.size}
          onChange={(event) => change({ size: event.target.value as SizeCode | '' })}
          aria-label="סינון לפי מידה"
          className="min-h-11 border border-control bg-white px-3 text-base"
        >
          <option value="">כל המידות</option>
          {SIZE_ORDER.map((code) => (
            <option key={code} value={code}>
              {getSizeBand(code).label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 min-h-6 text-sm text-ink-muted" aria-live="polite">
        {isLoading && 'טוענים מוצרים משילב…'}
        {page && (
          <>
            {page.total.toLocaleString('he-IL')} מוצרים במלאי · <FetchedAt iso={page.fetchedAt} />
          </>
        )}
      </div>

      {products.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <li key={product.id}>
              <ProductCard
                product={product}
                variant={
                  request.size
                    ? variantForSize(product, request.size)
                    : product.variants.length === 1
                      ? product.variants[0]
                      : null
                }
              />
            </li>
          ))}
        </ul>
      )}

      {isLoading && !isAppending && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
          {Array.from({ length: 8 }, (_, index) => (
            <li key={index} className="h-80 animate-pulse rounded-card bg-mist" />
          ))}
        </ul>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-card bg-brand-tint p-6 text-center">
          <p className="font-bold">{error}</p>
          <button
            type="button"
            onClick={() =>
              setRequest((current) => ({ ...current, attempt: current.attempt + 1 }))
            }
            className="mt-3 min-h-11 bg-brand px-6 font-bold text-white hover:bg-brand-dark"
          >
            נסו שוב
          </button>
        </div>
      )}

      {page?.total === 0 && (
        <p className="mt-4 rounded-card bg-mist p-8 text-center">
          אין מוצרים במלאי שמתאימים לחיפוש. נסו מידה אחרת או מילה כללית יותר.
        </p>
      )}

      {(page?.hasMore || isAppending) && (
        <button
          type="button"
          disabled={isAppending}
          onClick={() => setRequest((current) => ({ ...current, page: current.page + 1 }))}
          className="mx-auto mt-6 block min-h-11 border border-brand px-8 font-bold text-brand hover:bg-brand-tint disabled:opacity-60"
        >
          {isAppending ? 'טוענים…' : 'עוד מוצרים'}
        </button>
      )}
    </div>
  );
}
