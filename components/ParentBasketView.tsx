'use client';

import { useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { FetchedAt } from '@/components/FetchedAt';
import { ProductCard } from '@/components/ProductCard';
import { getSizeBand } from '@/lib/engine';
import { checkLive } from '@/lib/liveCheck';
import { SIZE_BANDS } from '@/lib/sizeBands';
import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  SIZE_ORDER,
  STAGE_LABELS,
  type BasketItem,
  type CustomerProfile,
  type GeneratedBasket,
  type ProductCategory,
  type SizeCode,
} from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

/** Feedback from the last basket manipulation, shown under the controls. */
export interface BasketNotice {
  text: string;
  ok: boolean;
}

interface ParentBasketViewProps {
  basket: GeneratedBasket;
  customer: CustomerProfile;
  customers: CustomerProfile[];
  onSelectCustomer: (customerId: string) => void;
  onApplySize: (size: SizeCode) => void;
  onNaturalLanguage: (query: string) => void;
  onReset: () => void;
  notice: BasketNotice | null;
  /** True once the parent edited the basket, enabling the reset affordance. */
  isEdited: boolean;
  fetchedAt: string;
  /** Categories the store did not return this time. */
  failedCategories: ProductCategory[];
}

const TRIGGER_LABELS: Record<BasketItem['trigger'], string> = {
  milestone_gap: 'השלמת שלב',
  seasonal: 'מתאים לעונה',
  size_upgrade: 'עלייה במידה',
  weather: 'מזג אוויר',
  age_fit: 'מתאים לגיל',
};

export function ParentBasketView({
  basket,
  customer,
  customers,
  onSelectCustomer,
  onApplySize,
  onNaturalLanguage,
  onReset,
  notice,
  isEdited,
  fetchedAt,
  failedCategories,
}: ParentBasketViewProps) {
  const [query, setQuery] = useState('');
  const itemsKey = basket.items
    .map((item) => `${item.product.id}:${item.selectedVariant?.id ?? ''}`)
    .join('|');

  return (
    <div>
      {/* ----------------------- Demo profile picker ----------------------- */}
      <div role="group" aria-label="בחירת פרופיל להדגמה">
        <p className="text-sm text-ink-muted">בחרו פרופיל להדגמה</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
          {customers.map((profile) => {
            const isActive = profile.id === customer.id;
            return (
              <button
                key={profile.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectCustomer(profile.id)}
                className={cn(
                  'min-h-11 shrink-0 border px-4 py-1.5 text-start transition-colors',
                  isActive ? 'border-brand bg-brand-tint text-brand' : 'border-line hover:border-brand',
                )}
              >
                <span className="block text-base font-bold leading-tight">{profile.babyName}</span>
                <span className="block text-sm leading-tight">{profile.babyAgeMonths} חודשים</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="mt-4 bg-warm px-5 py-6 sm:px-8">
        <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{basket.headline}</h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed">{basket.summary}</p>
        <p className="mt-3 text-sm text-ink-muted">
          {STAGE_LABELS[basket.currentStage]} · {SEASON_LABELS[basket.season]} ·{' '}
          <FetchedAt iso={fetchedAt} />
        </p>
      </section>

      {failedCategories.length > 0 && (
        <p role="status" className="mt-4 rounded-card bg-brand-tint p-4 text-sm">
          לא הצלחנו לטעון עכשיו:{' '}
          {failedCategories.map((category) => CATEGORY_LABELS[category]).join(', ')}. שאר המוצרים
          מעודכנים.
        </p>
      )}

      {/* ----------------------------- Controls ----------------------------- */}
      <section className="mt-6 grid gap-6 border-b border-line pb-6 md:grid-cols-2">
        <div>
          <label className="block text-base font-bold" htmlFor="size-select">
            המידה של {customer.babyName}
          </label>
          <select
            id="size-select"
            value={basket.targetSize}
            onChange={(event) => onApplySize(event.target.value as SizeCode)}
            className="mt-2 min-h-11 w-full border border-control bg-white px-3 text-base"
          >
            {SIZE_ORDER.map((code) => (
              <option key={code} value={code}>
                {getSizeBand(code).label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {basket.growth.explanation}
          </p>
          <details className="mt-2 text-sm">
            <summary className="font-bold text-brand">סולם המידות</summary>
            <ul className="mt-2 space-y-1">
              {SIZE_BANDS.map((band) => (
                <li key={band.code} className={cn(band.code === basket.targetSize && 'font-bold')}>
                  {band.label} · {band.heightCmRange.min} עד {band.heightCmRange.max} ס״מ
                  {basket.growth.ownedSizes.includes(band.code) && ' · כבר נרכשה'}
                </li>
              ))}
            </ul>
          </details>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!query.trim()) return;
            onNaturalLanguage(query.trim());
            setQuery('');
          }}
        >
          <label className="block text-base font-bold" htmlFor="nl-input">
            מה תרצו לשנות בסל?
          </label>
          <div className="mt-2 flex">
            <input
              id="nl-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="לא רוצה מכנסיים קצרים, מעדיפה ארוכים"
              className="min-h-11 min-w-0 flex-1 border border-control px-3 text-base"
            />
            <button
              type="submit"
              aria-label="שליחת הבקשה"
              className="grid w-12 shrink-0 place-items-center bg-brand text-white hover:bg-brand-dark"
            >
              <Send className="size-4 rtl:-scale-x-100" aria-hidden />
            </button>
          </div>
          <div aria-live="polite">
            {notice && (
              <p
                className={cn(
                  'mt-3 p-3 text-sm leading-relaxed',
                  notice.ok ? 'bg-mist' : 'bg-brand-tint',
                )}
              >
                {notice.text}
              </p>
            )}
          </div>
          {isEdited && (
            <button
              type="button"
              onClick={onReset}
              className="mt-3 min-h-11 text-sm font-bold text-brand underline underline-offset-4"
            >
              חזרה להמלצה המקורית
            </button>
          )}
        </form>
      </section>

      {/* ------------------------------ Items ------------------------------ */}
      <section className="mt-6">
        <h2 className="text-xl font-bold">
          הסל של {customer.babyName}{' '}
          <span className="text-base font-normal text-ink-muted">
            ({basket.items.length} פריטים)
          </span>
        </h2>
        {basket.items.length > 0 ? (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {basket.items.map((item) => (
              <li key={item.product.id}>
                <ProductCard
                  product={item.product}
                  variant={item.selectedVariant}
                  badge={TRIGGER_LABELS[item.trigger]}
                  reason={item.reason}
                  quantity={item.quantity}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-card bg-mist p-8 text-center">
            אין כרגע בסל מוצרים זמינים. נסו מידה אחרת או חזרו להמלצה המקורית.
          </p>
        )}
      </section>

      {basket.items.length > 0 && <BasketTotal key={itemsKey} basket={basket} />}
    </div>
  );
}

/** Sticky total. The button re-reads every line from the store. */
function BasketTotal({ basket }: { basket: GeneratedBasket }) {
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<string[] | null>(null);
  const needsSize = basket.items.some(
    (item) => !item.selectedVariant && item.product.variants.length > 1,
  );

  const verify = async () => {
    setIsChecking(true);
    const checks = await Promise.all(
      basket.items.map(async (item) => ({
        name: item.product.name,
        check: await checkLive(item.product, item.selectedVariant),
      })),
    );
    setResult(
      checks.flatMap(({ name, check }) =>
        check.status === 'ok' ? [] : [`${name}: ${check.message}`],
      ),
    );
    setIsChecking(false);
  };

  return (
    <section
      aria-label="סיכום הסל"
      className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(77,77,77,0.08)]"
    >
      {result && (
        <div role="status" className="mb-2 max-h-28 overflow-y-auto text-sm">
          {result.length === 0 ? (
            <p>כל הפריטים במלאי והמחירים מעודכנים.</p>
          ) : (
            <ul className="text-brand">
              {result.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm">
            סה״כ <span className="ltr-nums text-xl font-bold">{formatPrice(basket.totalPrice)}</span>
          </p>
          <p className="text-xs text-ink-muted">
            {basket.totalSavings > 0 && `חיסכון ${formatPrice(basket.totalSavings)} · `}
            {needsSize ? 'יש לבחור מידת נעל או גרב באתר · ' : ''}לא כולל משלוח
          </p>
        </div>
        <button
          type="button"
          onClick={verify}
          disabled={isChecking}
          className="flex min-h-11 shrink-0 items-center gap-2 bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-70 sm:px-6"
        >
          <RefreshCw className={cn('size-4', isChecking && 'animate-spin')} aria-hidden />
          {isChecking ? 'בודקים…' : 'בדיקת מחיר ומלאי'}
        </button>
      </div>
    </section>
  );
}
