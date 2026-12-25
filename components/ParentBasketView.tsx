'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, Lightbulb, Plus, Send, ShoppingBasket } from 'lucide-react';
import { BasketTotal } from '@/components/BasketTotal';
import { CATEGORY_ICONS } from '@/components/categoryIcons';
import { FetchedAt } from '@/components/FetchedAt';
import { GrowthPath } from '@/components/GrowthPath';
import { JourneySection } from '@/components/JourneySection';
import { ProductCard } from '@/components/ProductCard';
import { SwapDialog } from '@/components/SwapDialog';
import { getAlternatives, getMilestoneRuleForAge, getSizeBand } from '@/lib/engine';
import { getJourney } from '@/lib/journey';
import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  STAGE_LABELS,
  type BasketItem,
  type CustomerProfile,
  type GeneratedBasket,
  type Product,
  type ProductCategory,
  type ProductVariant,
  type SizeCode,
} from '@/lib/types';
import { cn } from '@/lib/utils';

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
  onSelectVariant: (productId: string, variant: ProductVariant) => void;
  onReplaceItem: (productId: string, product: Product) => void;
  onRemoveItem: (item: BasketItem) => void;
  /** Name of the item just removed, while it can still be brought back. */
  removedName: string | null;
  onUndoRemove: () => void;
  /** Lines in the original suggestion. */
  fullCount: number;
  /** Live products, for finding alternatives. */
  catalog: Product[];
  now: Date;
  onNaturalLanguage: (query: string) => void;
  onReset: () => void;
  notice: BasketNotice | null;
  /** True once the parent edited the basket, enabling the reset affordance. */
  isEdited: boolean;
  fetchedAt: string;
  /** Categories the store did not return this time. */
  failedCategories: ProductCategory[];
}

const TRIGGERS: Record<BasketItem['trigger'], { label: string; className: string }> = {
  milestone_gap: { label: 'השלמת שלב', className: 'bg-brand text-white' },
  seasonal: { label: 'מתאים לעונה', className: 'bg-mint text-ink' },
  size_upgrade: { label: 'עלייה במידה', className: 'bg-blush text-brand-dark' },
  weather: { label: 'מזג אוויר', className: 'bg-mint text-ink' },
  age_fit: { label: 'מתאים לגיל', className: 'bg-sand text-ink' },
};

/** Ready-made requests, in words the basket parser understands. */
const REMOVE_PHRASES: Partial<Record<ProductCategory, string>> = {
  hat_accessories: 'בלי כובע',
  bath_care: 'בלי מגבת',
  outerwear: 'בלי מעיל',
  sleep_sack: 'בלי שק שינה',
  bodysuit: 'בלי בגד גוף',
  footie: 'בלי אוברול',
};

const PROFILE_COLORS = ['bg-blush', 'bg-mint', 'bg-sand'];

export function ParentBasketView({
  basket,
  customer,
  customers,
  onSelectCustomer,
  onApplySize,
  onSelectVariant,
  onReplaceItem,
  onRemoveItem,
  removedName,
  onUndoRemove,
  fullCount,
  catalog,
  now,
  onNaturalLanguage,
  onReset,
  notice,
  isEdited,
  fetchedAt,
  failedCategories,
}: ParentBasketViewProps) {
  const [query, setQuery] = useState('');
  const [swapping, setSwapping] = useState<BasketItem | null>(null);
  const journey = getJourney(customer, basket, now);
  const rule = getMilestoneRuleForAge(customer.babyAgeMonths);
  const inBasket = new Set(basket.items.map((item) => item.product.category));
  const missing = new Set(basket.gapCategories);
  const suggestions = basket.items
    .flatMap((item) => REMOVE_PHRASES[item.product.category] ?? [])
    .slice(0, 3);
  const itemsKey = basket.items
    .map((item) => `${item.product.id}:${item.selectedVariant?.id ?? ''}`)
    .join('|');

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ----------------------- Demo profile picker ----------------------- */}
      <div role="group" aria-label="בחירת פרופיל להדגמה">
        <p className="text-sm text-ink-muted">בחרו פרופיל להדגמה</p>
        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1">
          {customers.map((profile, index) => {
            const isActive = profile.id === customer.id;
            return (
              <button
                key={profile.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectCustomer(profile.id)}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-full bg-white p-1.5 pe-5 text-start ring-1 transition-colors',
                  isActive ? 'ring-2 ring-brand' : 'ring-line hover:ring-brand',
                )}
              >
                <span
                  className={cn(
                    'grid size-11 place-items-center rounded-full font-display text-lg font-bold',
                    isActive
                      ? 'bg-brand text-white'
                      : PROFILE_COLORS[index % PROFILE_COLORS.length],
                  )}
                  aria-hidden
                >
                  {profile.babyName[0]}
                </span>
                <span>
                  <span className="block text-base font-bold leading-tight">
                    {profile.babyName}
                  </span>
                  <span className="block text-sm leading-tight">
                    {profile.babyAgeMonths} חודשים
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------- Hero ------------------------------- */}
      <section className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-panel bg-blush px-6 py-8 sm:px-10 md:grid-cols-[1.15fr_1fr] md:py-10">
        <div>
          <p className="text-lg">שלום {customer.name.split(' ')[0]}, הכנו לך סל אישי</p>
          <h1 className="mt-1 text-4xl font-bold leading-[1.1] text-brand-dark sm:text-5xl">
            הסל של {customer.babyName}
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed">{journey.headline}</p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="לפי מה נבנה הסל">
            {[
              STAGE_LABELS[basket.currentStage],
              getSizeBand(basket.targetSize).label,
              `עונה: ${SEASON_LABELS[basket.season]}`,
            ].map((label) => (
              <li key={label} className="rounded-full bg-white px-4 py-1.5 text-sm font-bold">
                {label}
              </li>
            ))}
          </ul>
        </div>
        <HeroPhotos items={basket.items} />
      </section>

      {failedCategories.length > 0 && (
        <p role="status" className="rounded-card bg-sand px-5 py-4 text-sm">
          לא הצלחנו לטעון עכשיו:{' '}
          {failedCategories.map((category) => CATEGORY_LABELS[category]).join(', ')}. שאר המוצרים
          מעודכנים.
        </p>
      )}

      <JourneySection customer={customer} journey={journey} />

      <GrowthPath
        babyName={customer.babyName}
        growth={basket.growth}
        targetSize={basket.targetSize}
        onApplySize={onApplySize}
      />

      {/* -------------------- Stage checklist and basket edits -------------------- */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section aria-labelledby="stage-title" className="rounded-panel bg-mint p-6 sm:p-8">
          <h2 id="stage-title" className="text-xl font-bold">
            מה צריך בשלב הזה
          </h2>
          <p className="mt-2 text-base leading-relaxed">{rule.description}</p>
          <ul className="mt-4 space-y-2.5">
            {rule.requiredCategories.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              const isOwned = !missing.has(category);
              const isAdded = !isOwned && inBasket.has(category);
              const outgrown = isOwned ? undefined : journey.outgrown.get(category);
              return (
                <li key={category} className="flex items-center gap-3 rounded-full bg-white p-1.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 text-base font-bold">
                    {CATEGORY_LABELS[category]}
                    {outgrown && (
                      <span className="block text-sm font-normal leading-tight">
                        יש במידה {outgrown}, כבר קטן
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'flex shrink-0 items-center gap-1 pe-3 text-sm',
                      isAdded && 'font-bold text-brand',
                    )}
                  >
                    {isOwned ? (
                      <Check className="size-4" aria-hidden />
                    ) : isAdded ? (
                      <ShoppingBasket className="size-4" aria-hidden />
                    ) : (
                      <Plus className="size-4" aria-hidden />
                    )}
                    {isOwned ? 'כבר יש' : isAdded ? 'בסל שלך' : 'עוד חסר'}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 flex gap-2.5 text-base leading-relaxed">
            <Lightbulb className="mt-0.5 size-5 shrink-0" aria-hidden />
            {rule.parentingTip}
          </p>
        </section>

        <section aria-labelledby="edit-title" className="rounded-panel bg-white p-6 sm:p-8">
          <h2 id="edit-title" className="text-xl font-bold">
            רוצים לשנות משהו?
          </h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!query.trim()) return;
              onNaturalLanguage(query.trim());
              setQuery('');
            }}
          >
            <label className="mt-2 block text-base" htmlFor="nl-input">
              כתבו במילים שלכם, ונעדכן את הסל.
            </label>
            <div className="mt-4 flex rounded-full border border-control bg-white p-1 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand">
              <input
                id="nl-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="מעדיפה מכנסיים ארוכים"
                className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent px-4 text-base outline-none"
              />
              <button
                type="submit"
                aria-label="עדכון הסל"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white hover:bg-brand-dark"
              >
                <Send className="size-4 rtl:-scale-x-100" aria-hidden />
              </button>
            </div>
          </form>
          {suggestions.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="בקשות מוכנות">
              {suggestions.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => onNaturalLanguage(phrase)}
                  className="min-h-11 rounded-full bg-sand px-4 text-sm font-bold transition-colors hover:bg-blush"
                >
                  {phrase}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite">
            {notice && (
              <p
                className={cn(
                  'mt-4 rounded-3xl px-5 py-3.5 text-sm leading-relaxed',
                  notice.ok ? 'bg-mint' : 'bg-blush',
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
              className="mt-3 min-h-11 rounded-full px-2 text-sm font-bold text-brand underline underline-offset-4"
            >
              חזרה להמלצה המקורית
            </button>
          )}
        </section>
      </div>

      {/* ------------------------------ Items ------------------------------ */}
      <section aria-labelledby="items-title">
        <h2 id="items-title" className="text-2xl font-bold sm:text-3xl">
          מה שמנו בסל
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          <FetchedAt iso={fetchedAt} />
        </p>
        <div aria-live="polite">
          {removedName && (
            <p className="mt-4 flex flex-wrap items-center justify-between gap-x-4 rounded-3xl bg-blush px-5 py-2 text-sm">
              <span>הסרנו מהסל את {removedName}.</span>
              <button
                type="button"
                onClick={onUndoRemove}
                className="min-h-11 rounded-full px-2 font-bold text-brand-dark underline underline-offset-4"
              >
                להחזיר לסל
              </button>
            </p>
          )}
        </div>
        {basket.items.length > 0 ? (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {basket.items.map((item) => (
              <li key={item.product.id}>
                <ProductCard
                  product={item.product}
                  variant={item.selectedVariant}
                  badge={TRIGGERS[item.trigger]}
                  reason={item.reason}
                  quantity={item.quantity}
                  onSelectVariant={(variant) => onSelectVariant(item.product.id, variant)}
                  onSwap={() => setSwapping(item)}
                  onRemove={() => onRemoveItem(item)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-panel bg-sand p-8 text-center">
            אין כרגע בסל מוצרים זמינים. נסו מידה אחרת או חזרו להמלצה המקורית.
          </p>
        )}
      </section>

      {basket.items.length > 0 && (
        <BasketTotal key={itemsKey} basket={basket} fullCount={fullCount} />
      )}

      {swapping && (
        <SwapDialog
          item={swapping}
          alternatives={getAlternatives(basket, swapping, catalog)}
          size={basket.targetSize}
          onPick={(product) => {
            onReplaceItem(swapping.product.id, product);
            setSwapping(null);
          }}
          onClose={() => setSwapping(null)}
        />
      )}
    </div>
  );
}

/** Live photos of what is in the basket, in overlapping round frames. */
function HeroPhotos({ items }: { items: BasketItem[] }) {
  const photos = items.filter((item) => item.product.images.length > 0).slice(0, 3);
  const frames = [
    'z-10 w-[52%] start-[24%] top-0',
    'w-[42%] start-0 bottom-0',
    'z-20 w-[38%] end-0 bottom-[6%]',
  ];
  if (photos.length === 0) return null;

  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-sm md:max-w-md" aria-hidden>
      {photos.map((item, index) => (
        <span
          key={item.product.id}
          className={cn(
            'absolute aspect-square overflow-hidden rounded-full bg-white ring-8 ring-white',
            frames[index],
          )}
        >
          <Image
            src={item.product.images[0]}
            alt=""
            fill
            sizes="230px"
            loading="eager"
            className="object-cover"
          />
        </span>
      ))}
    </div>
  );
}
