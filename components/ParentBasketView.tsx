'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, Lightbulb, Plus, ShoppingBasket } from 'lucide-react';
import { BasketChat, type ChatMessage } from '@/components/BasketChat';
import { BasketTotal } from '@/components/BasketTotal';
import { CATEGORY_ICONS } from '@/components/categoryIcons';
import { FetchedAt } from '@/components/FetchedAt';
import { GrowthPath } from '@/components/GrowthPath';
import { JourneySection } from '@/components/JourneySection';
import { KidPortrait } from '@/components/KidPortrait';
import { ProductCard } from '@/components/ProductCard';
import { SwapDialog } from '@/components/SwapDialog';
import type { ChatProduct } from '@/lib/basketChat';
import {
  getAlternatives,
  getColorOptions,
  getMilestoneRuleForAge,
  getSizeBand,
  variantLike,
} from '@/lib/engine';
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

interface ParentBasketViewProps {
  basket: GeneratedBasket;
  customer: CustomerProfile;
  customers: CustomerProfile[];
  onSelectCustomer: (customerId: string) => void;
  onApplySize: (size: SizeCode) => void;
  /** What the last size change did to the basket. */
  sizeNotice: string | null;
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
  messages: ChatMessage[];
  onSendChat: (text: string) => void;
  onAddOption: (option: ChatProduct) => void;
  onReset: () => void;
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
  requested: { label: 'לבקשתכם', className: 'bg-mint text-ink' },
  essential: { label: 'תמיד צריך', className: 'bg-blush text-brand-dark' },
};

export function ParentBasketView({
  basket,
  customer,
  customers,
  onSelectCustomer,
  onApplySize,
  sizeNotice,
  onSelectVariant,
  onReplaceItem,
  onRemoveItem,
  removedName,
  onUndoRemove,
  fullCount,
  catalog,
  now,
  messages,
  onSendChat,
  onAddOption,
  onReset,
  isEdited,
  fetchedAt,
  failedCategories,
}: ParentBasketViewProps) {
  const [picking, setPicking] = useState<{ item: BasketItem; mode: 'any' | 'color' } | null>(
    null,
  );
  const journey = getJourney(customer, basket, now);
  const rule = getMilestoneRuleForAge(customer.babyAgeMonths);
  const inBasket = new Set(basket.items.map((item) => item.product.category));
  const missing = new Set(basket.gapCategories);
  const hasColors = (item: BasketItem): boolean => {
    const { sameModel, similar } = getColorOptions(basket, item, catalog);
    return sameModel.length + similar.length > 0;
  };
  const itemsKey = basket.items
    .map((item) => `${item.product.id}:${item.selectedVariant?.id ?? ''}`)
    .join('|');

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ----------------------- Demo profile picker ----------------------- */}
      <div role="group" aria-label="בחירת פרופיל להדגמה">
        <p className="text-sm text-ink-muted">בחרו פרופיל להדגמה</p>
        <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1">
          {customers.map((profile) => {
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
                <span className="size-12 shrink-0 overflow-hidden rounded-full" aria-hidden>
                  <KidPortrait customer={profile} />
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
        <HeroPhotos customer={customer} items={basket.items} />
      </section>

      {failedCategories.length > 0 && (
        <p role="status" className="rounded-card bg-sand px-5 py-4 text-sm">
          לא הצלחנו לטעון עכשיו:{' '}
          {failedCategories.map((category) => CATEGORY_LABELS[category]).join(', ')}. שאר
          המוצרים מעודכנים.
        </p>
      )}

      <JourneySection customer={customer} journey={journey} />

      <GrowthPath
        babyName={customer.babyName}
        growth={basket.growth}
        targetSize={basket.targetSize}
        notice={sizeNotice}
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
                <li
                  key={category}
                  className="flex items-center gap-3 rounded-full bg-white p-1.5"
                >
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

        <BasketChat
          babyName={customer.babyName}
          basket={basket}
          messages={messages}
          onSend={onSendChat}
          onAddOption={onAddOption}
          isEdited={isEdited}
          onReset={onReset}
        />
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
                  onRecolor={
                    hasColors(item) ? () => setPicking({ item, mode: 'color' }) : undefined
                  }
                  onSwap={() => setPicking({ item, mode: 'any' })}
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

      {picking && (
        <SwapDialog
          key={`${picking.item.product.id}:${picking.mode}`}
          item={picking.item}
          options={
            picking.mode === 'color'
              ? getColorOptions(basket, picking.item, catalog)
              : { sameModel: [], similar: getAlternatives(basket, picking.item, catalog) }
          }
          mode={picking.mode}
          getVariant={(product) =>
            variantLike(product, picking.item, basket.targetSize).variant
          }
          onPick={(product) => {
            onReplaceItem(picking.item.product.id, product);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}

/** The child in the middle, with live photos of two items from the basket. */
function HeroPhotos({ customer, items }: { customer: CustomerProfile; items: BasketItem[] }) {
  const photos = items.filter((item) => item.product.images.length > 0).slice(0, 2);
  const frames = ['w-[36%] start-0 bottom-0', 'w-[32%] end-0 bottom-[8%]'];

  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-sm md:max-w-md">
      <span className="absolute start-[16%] top-0 aspect-square w-[68%] overflow-hidden rounded-full ring-8 ring-white">
        <KidPortrait customer={customer} isLabelled />
      </span>
      {photos.map((item, index) => (
        <span
          key={item.product.id}
          className={cn(
            'absolute aspect-square overflow-hidden rounded-full bg-white ring-[6px] ring-white',
            frames[index],
          )}
        >
          <Image
            src={item.product.images[0]}
            alt=""
            fill
            sizes="160px"
            loading="eager"
            className="object-cover"
          />
        </span>
      ))}
    </div>
  );
}
