'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { BasketChat, type ChatMessage } from '@/components/BasketChat';
import { BasketLine } from '@/components/BasketLine';
import { BasketTotal } from '@/components/BasketTotal';
import { CheckoutButton } from '@/components/CheckoutButton';
import { FetchedAt } from '@/components/FetchedAt';
import { GrowthPath } from '@/components/GrowthPath';
import { JourneySection } from '@/components/JourneySection';
import { KidPortrait } from '@/components/KidPortrait';
import { Opening } from '@/components/Opening';
import { PartialNotice } from '@/components/PartialNotice';
import { PromotionsSection } from '@/components/PromotionsSection';
import { ShippingProgress } from '@/components/ShippingProgress';
import { SwapDialog } from '@/components/SwapDialog';
import type { ChatProduct } from '@/lib/basketChat';
import {
  getAlternatives,
  getColorOptions,
  getMilestoneRuleForAge,
  sizeName,
  variantLike,
} from '@/lib/engine';
import { getJourney } from '@/lib/journey';
import {
  CATEGORY_LABELS,
  SEASON_LABELS,
  type BasketItem,
  type CustomerProfile,
  type GeneratedBasket,
  type Product,
  type ProductCategory,
  type ProductVariant,
  type SizeCode,
} from '@/lib/types';
import { FREE_SHIPPING_FROM } from '@/lib/shipping';
import { promotionsNow, type Deal, type Promotion } from '@/lib/promotions';
import { useCheckout } from '@/lib/useCheckout';
import { cn } from '@/lib/utils';

interface ParentBasketViewProps {
  basket: GeneratedBasket;
  customer: CustomerProfile;
  customers: CustomerProfile[];
  onSelectCustomer: (customerId: string) => void;
  onApplySize: (size: SizeCode) => void;
  /** What the last size change did to the basket. */
  sizeNotice: string | null;
  onSelectVariant: (itemId: string, variant: ProductVariant) => void;
  onChangeQuantity: (itemId: string, quantity: number) => void;
  onReplaceItem: (itemId: string, product: Product) => void;
  onRemoveItem: (item: BasketItem) => void;
  /** Name of the item just removed, while it can still be brought back. */
  removedName: string | null;
  onUndoRemove: () => void;
  /** Live products, for finding alternatives. */
  catalog: Product[];
  now: Date;
  messages: ChatMessage[];
  onSendChat: (text: string) => void;
  onAddOption: (option: ChatProduct) => void;
  promotions: Promotion[];
  onAddDeal: (deal: Deal) => void;
  /** Product just added from the promotions, while the confirmation shows. */
  addedName: string | null;
  /** Saved lines that sold out since the last visit. */
  goneNames: string[];
  onReset: () => void;
  /** True once the parent edited the basket, enabling the reset affordance. */
  isEdited: boolean;
  fetchedAt: string;
  /** Categories the store did not return this time. */
  failedCategories: ProductCategory[];
}

interface Group {
  title: string;
  items: BasketItem[];
}

/**
 * The basket told by reason: what the child grew into, what suits the age, what always
 * runs out, and what the parent added. The heading says why, so no line needs a badge.
 */
function groupByReason(
  basket: GeneratedBasket,
  outgrown: ReadonlyMap<ProductCategory, SizeCode>,
): Group[] {
  const isForSize = (item: BasketItem) => outgrown.has(item.product.category);
  const isForSeason = (item: BasketItem) => item.product.season === basket.season;
  const isOwnChoice = (item: BasketItem) =>
    item.trigger === 'requested' || item.trigger === 'essential';
  const isForChange = (item: BasketItem) =>
    !isOwnChoice(item) && (isForSize(item) || isForSeason(item));

  const change = basket.items.filter(isForChange);
  const season = `ל${SEASON_LABELS[basket.season]}`;
  const changeTitle = !change.some(isForSize)
    ? season
    : change.some(isForSeason)
      ? `למידה החדשה ו${season}`
      : 'למידה החדשה';

  return [
    { title: changeTitle, items: change },
    {
      title: 'לגיל הזה',
      items: basket.items.filter((item) => !isOwnChoice(item) && !isForChange(item)),
    },
    {
      title: 'מה שתמיד צריך',
      items: basket.items.filter((item) => item.trigger === 'essential'),
    },
    {
      title: 'מה שהוספתם',
      items: basket.items.filter((item) => item.trigger === 'requested'),
    },
  ].filter((group) => group.items.length > 0);
}

export function ParentBasketView({
  basket,
  customer,
  customers,
  onSelectCustomer,
  onApplySize,
  sizeNotice,
  onSelectVariant,
  onChangeQuantity,
  onReplaceItem,
  onRemoveItem,
  removedName,
  onUndoRemove,
  catalog,
  now,
  messages,
  onSendChat,
  onAddOption,
  promotions,
  onAddDeal,
  addedName,
  goneNames,
  onReset,
  isEdited,
  fetchedAt,
  failedCategories,
}: ParentBasketViewProps) {
  const [picking, setPicking] = useState<{ item: BasketItem; mode: 'any' | 'color' } | null>(
    null,
  );
  const [isChatOpen, setIsChatOpen] = useState(false);
  const journey = getJourney(customer, basket, now);
  const rule = getMilestoneRuleForAge(customer.babyAgeMonths);
  const checkout = useCheckout(basket);
  const groups = groupByReason(basket, journey.outgrown);
  const inBasket = new Set(basket.items.map((item) => item.product.category));
  const missing = new Set(basket.gapCategories);
  const hasColors = (item: BasketItem): boolean => {
    const { sameModel, similar } = getColorOptions(basket, item, catalog);
    return sameModel.length + similar.length > 0;
  };
  const current = promotionsNow(promotions, now);
  const promotionOf = (product: Product): string | undefined =>
    current.find((promotion) => promotion.productIds.includes(product.id))?.title;

  const lastAdded = addedName
    ? basket.items.findLast((item) => item.trigger === 'requested')?.id
    : null;

  return (
    <div>
      {/* ----------------------- Demo profile picker ----------------------- */}
      <div
        role="group"
        aria-label="בחירת פרופיל להדגמה"
        className="rail flex gap-1 pb-3 sm:gap-2"
      >
        {customers.map((profile) => {
          const isActive = profile.id === customer.id;
          return (
            <button
              key={profile.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCustomer(profile.id)}
              className={cn(
                'flex min-h-11 shrink-0 items-center gap-2 rounded-full pe-3.5 ps-1 text-sm transition-colors',
                isActive ? 'bg-white font-semibold' : 'text-ink-muted hover:bg-white/60',
              )}
            >
              <span className="size-9 shrink-0 overflow-hidden rounded-full" aria-hidden>
                <KidPortrait customer={profile} />
              </span>
              {profile.babyName}
              <span className="sr-only">{profile.babyAgeMonths} חודשים</span>
            </button>
          );
        })}
      </div>

      <Opening key={customer.id} journey={journey} items={basket.items} />

      {failedCategories.length > 0 && (
        <div className="mt-8">
          <PartialNotice failed={failedCategories} />
        </div>
      )}

      <div className="mt-10 items-start gap-x-14 sm:mt-12 lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_21.5rem]">
        <div className="min-w-0">
          {/* ----------------------------- Basket ----------------------------- */}
          <section aria-labelledby="items-title" className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              <h2
                id="items-title"
                tabIndex={-1}
                className="scroll-mt-6 text-2xl font-medium outline-none sm:text-4xl"
              >
                הסל החכם שלי
              </h2>
              {isEdited && (
                <button
                  type="button"
                  onClick={onReset}
                  className="min-h-11 text-sm font-semibold text-brand underline underline-offset-4"
                >
                  חזרה להמלצה המקורית
                </button>
              )}
            </div>

            {basket.items.length > 0 && (
              <div className="mt-1 lg:hidden">
                <ShippingProgress total={basket.totalPrice} />
              </div>
            )}

            {/* On a phone the products come first and the checklist follows them. */}
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 max-sm:order-1 max-sm:mt-6">
              <h3 className="max-sm:w-full">מה טוב שיהיה בארון עכשיו:</h3>
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {rule.requiredCategories.map((category) => {
                  const isOwned = !missing.has(category);
                  const isAdded = !isOwned && inBasket.has(category);
                  const isCovered = isOwned || isAdded;
                  return (
                    <li
                      key={category}
                      className={cn(
                        'flex items-center gap-1.5',
                        isCovered ? 'text-trust' : 'text-ink-muted',
                      )}
                    >
                      {isCovered && <Check className="size-4" strokeWidth={2.5} aria-hidden />}
                      {CATEGORY_LABELS[category]}
                      <span className={isCovered ? 'sr-only' : ''}>
                        {isOwned ? ', כבר יש' : isAdded ? ', בסל' : ' (עוד חסר)'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div aria-live="polite">
              {goneNames.length > 0 && !removedName && (
                <p className="mt-4 rounded-2xl bg-white px-5 py-3 text-sm">
                  אזל בשילב מאז הביקור הקודם, ולכן ירד מהסל: {goneNames.join(', ')}.
                </p>
              )}
              {removedName && (
                <UndoNotice key={removedName} name={removedName} onUndo={onUndoRemove} />
              )}
            </div>

            <div role="group" aria-label="המוצרים בסל">
              {groups.map((group) => (
                <div key={group.title} className="mt-6 first:mt-5 sm:mt-10 sm:first:mt-8">
                  <h3 className="border-b border-ink/10 pb-2 font-display text-base font-medium text-brand sm:text-lg">
                    {group.title}
                  </h3>
                  <ul>
                    {group.items.map((item) => (
                      <li
                        key={item.id}
                        className={cn('rounded-2xl', item.id === lastAdded && 'just-added')}
                      >
                        <BasketLine
                          item={item}
                          targetSize={basket.targetSize}
                          promotion={promotionOf(item.product)}
                          onChangeQuantity={(quantity) => onChangeQuantity(item.id, quantity)}
                          onSelectVariant={(variant) => onSelectVariant(item.id, variant)}
                          onRecolor={
                            hasColors(item)
                              ? () => setPicking({ item, mode: 'color' })
                              : undefined
                          }
                          onSwap={() => setPicking({ item, mode: 'any' })}
                          onRemove={() => onRemoveItem(item)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              className="group mt-4 flex min-h-16 w-full items-center gap-4 rounded-full bg-white/80 py-2 pe-6 ps-2 text-start ring-1 ring-inset ring-control transition-colors hover:bg-white hover:ring-brand"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-tint text-brand">
                <Plus className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold text-brand">חסר משהו?</span>
                <span className="block text-sm text-ink-muted">ספרו לנו ונמצא לכם</span>
              </span>
            </button>
            <p className="mt-3 text-xs text-ink-muted max-sm:order-2">
              <FetchedAt iso={fetchedAt} />
            </p>
          </section>

          <GrowthPath
            babyName={customer.babyName}
            growth={basket.growth}
            targetSize={basket.targetSize}
            notice={sizeNotice}
            onApplySize={onApplySize}
          >
            <JourneySection customer={customer} journey={journey} />
          </GrowthPath>

          <PromotionsSection
            promotions={promotions}
            customer={customer}
            basket={basket}
            catalog={catalog}
            now={now}
            onAdd={onAddDeal}
          />

          {/* ------------------------------ Close ------------------------------ */}
          {basket.items.length > 0 && (
            <section aria-labelledby="ready-title" className="mt-16 sm:mt-24">
              <h2 id="ready-title" className="text-2xl font-medium sm:text-4xl">
                הסל של {customer.babyName} מוכן
              </h2>
              <p className="mt-3 max-w-prose text-base leading-relaxed sm:text-lg">
                הכול נבחר לפי המידה והעונה — בלחיצה אחת הפריטים עוברים ישר לעגלה המאובטחת שלך
                בשילב.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-base font-medium text-trust">
                {[
                  basket.totalPrice >= FREE_SHIPPING_FROM
                    ? 'משלוח חינם'
                    : `משלוח חינם מעל ${FREE_SHIPPING_FROM} ₪`,
                  'החלפה נוחה בסניפי שילב',
                  'קנייה מאובטחת',
                ].map((promise) => (
                  <li key={promise} className="flex items-center gap-1.5">
                    <Check className="size-4 shrink-0" strokeWidth={2.5} aria-hidden />
                    {promise}
                  </li>
                ))}
              </ul>
              {/* On small screens the bar right below already holds this button. */}
              <CheckoutButton
                checkout={checkout}
                className="mt-7 min-h-14 px-10 text-lg max-lg:hidden"
              />
            </section>
          )}
        </div>

        {basket.items.length > 0 && (
          <BasketTotal
            basket={basket}
            checkout={checkout}
            addedName={addedName}
            hasPromotion={basket.items.some((item) => promotionOf(item.product))}
          />
        )}
      </div>

      {isChatOpen && (
        <BasketChat
          babyName={customer.babyName}
          basket={basket}
          messages={messages}
          onSend={onSendChat}
          onAddOption={onAddOption}
          onClose={() => setIsChatOpen(false)}
        />
      )}

      {picking && (
        <SwapDialog
          key={`${picking.item.id}:${picking.mode}`}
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
          getSizeName={(product, variant) => sizeName(product, variant, basket.targetSize)}
          onPick={(product) => {
            onReplaceItem(picking.item.id, product);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}

/** What was removed, with the way back. The removed card held the focus, so it moves here. */
function UndoNotice({ name, onUndo }: { name: string; onUndo: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  return (
    <p className="mt-4 flex flex-wrap items-center justify-between gap-x-4 rounded-2xl bg-white px-5 py-1.5 text-sm">
      <span>הסרנו מהסל את {name}.</span>
      <button
        ref={button}
        type="button"
        onClick={() => {
          onUndo();
          document.getElementById('items-title')?.focus({ preventScroll: true });
        }}
        className="min-h-11 rounded-full px-2 font-bold text-brand underline underline-offset-4"
      >
        להחזיר לסל
      </button>
    </p>
  );
}
