'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Plus } from 'lucide-react';
import { BasketChat, type ChatMessage } from '@/components/BasketChat';
import { BasketTotal } from '@/components/BasketTotal';
import { CATEGORY_ICONS } from '@/components/categoryIcons';
import { FetchedAt } from '@/components/FetchedAt';
import { GrowthPath } from '@/components/GrowthPath';
import { SeasonChange, SizeChange } from '@/components/Change';
import { CardRail } from '@/components/CardRail';
import { HeroStage } from '@/components/HeroStage';
import { JourneySection } from '@/components/JourneySection';
import { KidPortrait } from '@/components/KidPortrait';
import { MotionToggle } from '@/components/MotionToggle';
import { PartialNotice } from '@/components/PartialNotice';
import { ProductCard } from '@/components/ProductCard';
import { PromotionsSection } from '@/components/PromotionsSection';
import { ShippingBar } from '@/components/ShippingBar';
import { SwapDialog } from '@/components/SwapDialog';
import { Tilt } from '@/components/Tilt';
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
import { promotionsNow, type Deal, type Promotion } from '@/lib/promotions';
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
  onChangeQuantity: (productId: string, quantity: number) => void;
  onReplaceItem: (productId: string, product: Product) => void;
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

const EMPHASIS = 'bg-brand-tint text-brand';
const QUIET = 'bg-quiet-tint text-quiet';

const LABELS: Record<BasketItem['trigger'], { label: string; className: string }> = {
  milestone_gap: { label: 'לגיל הזה', className: QUIET },
  seasonal: { label: 'לעונה', className: EMPHASIS },
  size_upgrade: { label: 'מידה חדשה', className: EMPHASIS },
  weather: { label: 'מזג אוויר', className: EMPHASIS },
  age_fit: { label: 'לגיל הזה', className: QUIET },
  requested: { label: 'הוספתם', className: QUIET },
  essential: { label: 'תמיד צריך', className: QUIET },
};

/** The strongest true reason, in the order of the story: new size, then season, then age. */
function badgeFor(
  item: BasketItem,
  basket: GeneratedBasket,
  outgrown: ReadonlyMap<ProductCategory, SizeCode>,
) {
  if (item.trigger === 'requested' || item.trigger === 'essential') return LABELS[item.trigger];
  if (outgrown.has(item.product.category)) return LABELS.size_upgrade;
  if (item.product.season === basket.season) {
    return { label: `ל${SEASON_LABELS[basket.season]}`, className: EMPHASIS };
  }
  return LABELS[item.trigger];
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
  const inBasket = new Set(basket.items.map((item) => item.product.category));
  const missing = new Set(basket.gapCategories);
  const hasColors = (item: BasketItem): boolean => {
    const { sameModel, similar } = getColorOptions(basket, item, catalog);
    return sameModel.length + similar.length > 0;
  };
  const current = promotionsNow(promotions, now);
  const promotionOf = (product: Product): string | undefined =>
    current.find((promotion) => promotion.productIds.includes(product.id))?.title;

  return (
    <div className="space-y-6">
      {/* ----------------------- Demo profile picker ----------------------- */}
      <div role="group" aria-label="בחירת פרופיל להדגמה">
        <div className="rail flex gap-2 py-1">
          {customers.map((profile) => {
            const isActive = profile.id === customer.id;
            return (
              <button
                key={profile.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectCustomer(profile.id)}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-full bg-white p-1 pe-4 text-start ring-1 transition-colors',
                  isActive ? 'ring-2 ring-brand' : 'ring-line hover:ring-brand',
                )}
              >
                <span className="size-10 shrink-0 overflow-hidden rounded-full" aria-hidden>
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
      <section className="relative grid grid-cols-[minmax(0,1fr)_min(9rem,40%)] items-center gap-x-3 gap-y-2 overflow-hidden rounded-panel bg-hero px-5 ring-1 ring-inset ring-hero-line py-4 sm:px-10 md:grid-cols-[1.4fr_1fr] md:gap-x-6 md:py-7">
        <div className="md:self-end">
          <p className="text-sm sm:text-base">
            {customer.name.split(' ')[0]}, איך הזמן טס{' '}
            <span className="ms-1 inline-block">❤️</span>
          </p>
          <h1 className="mt-1 text-3xl font-bold leading-[1.1] sm:text-5xl md:text-6xl">
            הסל של {customer.babyName}
          </h1>
        </div>
        <div className="md:row-span-3">
          <HeroStage key={customer.id} items={basket.items} />
        </div>
        <p className="col-span-2 max-w-xl text-base leading-relaxed sm:text-lg md:col-span-1">
          {journey.headline}
        </p>
        <div className="col-span-2 flex flex-wrap gap-x-3 gap-y-2 pb-1 sm:gap-x-5 md:col-span-1 md:mt-3">
          <SizeChange from={journey.fromSize} to={journey.toSize} />
          <SeasonChange
            from={journey.fromSeason}
            to={journey.toSeason}
            fromKey={journey.fromSeasonKey}
            toKey={journey.toSeasonKey}
          />
        </div>
        <div className="absolute end-0 top-0 md:end-2 md:top-2">
          <MotionToggle />
        </div>
      </section>

      {failedCategories.length > 0 && <PartialNotice failed={failedCategories} />}

      <div>
        {/* ------------------------------ Items ------------------------------ */}
        <section
          aria-labelledby="items-title"
          className="band flex flex-col border-y border-line bg-muted pb-6 pt-6 sm:pb-10 sm:pt-10"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <h2
              id="items-title"
              tabIndex={-1}
              className="scroll-mt-4 text-2xl font-bold outline-none sm:text-4xl"
            >
              הסל החכם שלי
            </h2>
            {isEdited && (
              <button
                type="button"
                onClick={onReset}
                className="min-h-11 text-sm font-bold text-brand underline underline-offset-4"
              >
                חזרה להמלצה המקורית
              </button>
            )}
          </div>

          {/* On a phone the products come first and the checklist follows them. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm max-sm:order-1 max-sm:mt-4">
            <h3 className="font-bold">מה טוב שיהיה בארון עכשיו:</h3>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {rule.requiredCategories.map((category) => {
                const Icon = CATEGORY_ICONS[category];
                const isOwned = !missing.has(category);
                const isAdded = !isOwned && inBasket.has(category);
                return (
                  <li
                    key={category}
                    className={cn(
                      'flex items-center gap-1.5',
                      isOwned || isAdded ? 'font-medium text-trust' : 'text-ink-muted',
                    )}
                  >
                    {isOwned || isAdded ? (
                      <Check className="size-4" strokeWidth={3} aria-hidden />
                    ) : (
                      <Icon className="size-4" aria-hidden />
                    )}
                    {CATEGORY_LABELS[category]}
                    <span className="sr-only">
                      {isOwned ? ', כבר יש' : isAdded ? ', בסל' : ', עוד חסר'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {basket.items.length > 0 && <ShippingBar total={basket.totalPrice} />}

          <div aria-live="polite">
            {goneNames.length > 0 && !removedName && (
              <p className="mt-3 rounded-3xl bg-white px-5 py-3 text-sm">
                אזל בשילב מאז הביקור הקודם, ולכן ירד מהסל: {goneNames.join(', ')}.
              </p>
            )}
            {removedName && (
              <UndoNotice key={removedName} name={removedName} onUndo={onUndoRemove} />
            )}
          </div>

          <CardRail
            label="המוצרים בסל"
            arrowsAt="8.25rem"
            newestId={
              basket.items.findLast((item) => item.trigger === 'requested')?.product.id ?? null
            }
          >
            {basket.items.map((item) => (
              <li key={item.product.id} className="w-[14rem] shrink-0 snap-start sm:w-60">
                {/* Animated inside the item: moving the item itself shifts where the rail snaps. */}
                <div className="card-in h-full">
                  <Tilt>
                    <ProductCard
                      product={item.product}
                      variant={item.selectedVariant}
                      badge={badgeFor(item, basket, journey.outgrown)}
                      reason={item.reason}
                      quantity={item.quantity}
                      targetSize={basket.targetSize}
                      promotion={promotionOf(item.product)}
                      onChangeQuantity={(quantity) =>
                        onChangeQuantity(item.product.id, quantity)
                      }
                      onSelectVariant={(variant) => onSelectVariant(item.product.id, variant)}
                      onRecolor={
                        hasColors(item) ? () => setPicking({ item, mode: 'color' }) : undefined
                      }
                      onSwap={() => setPicking({ item, mode: 'any' })}
                      onRemove={() => onRemoveItem(item)}
                    />
                  </Tilt>
                </div>
              </li>
            ))}
            <li className="w-44 shrink-0 snap-start sm:w-56">
              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                className="flex h-full min-h-48 w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-control p-4 text-center transition-colors hover:border-brand hover:bg-white"
              >
                <span className="grid size-14 place-items-center rounded-full bg-brand-tint text-brand">
                  <Plus className="size-7" aria-hidden />
                </span>
                <span className="text-base font-bold text-brand">חסר משהו?</span>
                <span className="text-sm">ספרו לנו ונמצא לכם</span>
              </button>
            </li>
          </CardRail>
          <p className="mt-3 text-xs text-ink-muted max-sm:order-2">
            <FetchedAt iso={fetchedAt} />
          </p>
        </section>

        <PromotionsSection
          promotions={promotions}
          customer={customer}
          basket={basket}
          catalog={catalog}
          now={now}
          onAdd={onAddDeal}
        />

        <GrowthPath
          babyName={customer.babyName}
          growth={basket.growth}
          targetSize={basket.targetSize}
          notice={sizeNotice}
          onApplySize={onApplySize}
        />

        <JourneySection customer={customer} journey={journey} />
      </div>

      {isChatOpen ? (
        <BasketChat
          babyName={customer.babyName}
          basket={basket}
          messages={messages}
          onSend={onSendChat}
          onAddOption={onAddOption}
          onClose={() => setIsChatOpen(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-32 end-3 z-40 grid size-14 place-items-center rounded-full bg-white text-brand shadow-[0_8px_20px_-8px_rgba(31,27,28,0.35)] ring-1 ring-control transition-colors hover:bg-brand-tint sm:bottom-28 lg:bottom-6 lg:end-6"
          aria-label="צ׳אט להוספת מוצרים"
        >
          <MessageCircle className="size-6" aria-hidden />
        </button>
      )}

      {basket.items.length > 0 && (
        <BasketTotal
          basket={basket}
          addedName={addedName}
          hasPromotion={basket.items.some((item) => promotionOf(item.product))}
        />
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
          getSizeName={(product, variant) => sizeName(product, variant, basket.targetSize)}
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

/** What was removed, with the way back. The removed card held the focus, so it moves here. */
function UndoNotice({ name, onUndo }: { name: string; onUndo: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  return (
    <p className="mt-3 flex flex-wrap items-center justify-between gap-x-4 rounded-3xl bg-white px-5 py-2 text-sm">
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
