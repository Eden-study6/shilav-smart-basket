import { ArrowLeft } from 'lucide-react';
import { Garment } from '@/components/Garment';
import type { Journey } from '@/lib/journey';
import type { BasketItem, Product, ProductCategory } from '@/lib/types';

const MAX_LAID_OUT = 3;

const CLOTHES: ReadonlySet<ProductCategory> = new Set<ProductCategory>([
  'bodysuit',
  'footie',
  'crawling_pants',
  'outerwear',
  'sleep_sack',
  'hat_accessories',
  'socks_shoes',
  'first_walk',
]);

/** What makes the picture: one of each kind of clothes, then the rest; packs come last. */
function laidOut(items: BasketItem[]) {
  const products = items
    .map((item) => item.product)
    .filter((product) => product.images.length > 0);
  const rank = (product: Product, index: number) => {
    if (product.category === 'diapers' || product.category === 'wipes') return 3;
    if (!CLOTHES.has(product.category)) return 2;
    return products.findIndex(({ category }) => category === product.category) === index
      ? 0
      : 1;
  };
  return products
    .map((product, index) => ({ product, rank: rank(product, index) }))
    .sort((a, b) => a.rank - b.rank)
    .filter(({ rank: place }, _, [first]) => place < 3 || first.rank === 3)
    .slice(0, MAX_LAID_OUT)
    .map(({ product }) => product);
}

/** The feeling first: the child grew, and what he needs is already laid out. */
export function Opening({ journey, items }: { journey: Journey; items: BasketItem[] }) {
  const products = laidOut(items);
  return (
    <section
      aria-labelledby="opening-title"
      className="opening grid items-center gap-x-10 gap-y-3 rounded-[1.75rem] px-4 pb-4 pt-5 sm:px-8 md:grid-cols-[1.15fr_1fr] md:rounded-[2.25rem] md:px-10 md:py-7"
    >
      <div className="contents *:min-w-0 md:block">
        <h1
          id="opening-title"
          className="break-words text-[2rem] font-normal leading-[1.12] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]"
        >
          <span className="block">{journey.title[0]}</span>
          <span className="block font-medium text-brand">{journey.title[1]}</span>
        </h1>
        <div className="max-md:order-last">
          <p className="max-w-[34rem] text-base font-semibold leading-relaxed sm:text-lg md:mt-5">
            {journey.fitted}
          </p>
          {/* On a phone the products matter more than a second sentence. */}
          <p className="mt-1 max-w-[34rem] text-lg leading-relaxed max-md:hidden">
            {journey.memory}
          </p>
          <dl className="mt-3 flex gap-2 sm:flex-wrap md:mt-5 md:gap-3">
            <Step label="מידה" from={journey.fromSize} to={journey.toSize} />
            <Step label="עונה" from={journey.fromSeason} to={journey.toSeason} />
          </dl>
        </div>
      </div>
      {products.length > 0 && (
        <div className="laid-out" data-count={products.length} aria-hidden>
          {products.map((product, index) => (
            <Garment
              key={product.id}
              product={product}
              sizes={
                index === 0
                  ? '(min-width: 48rem) 380px, 40vw'
                  : '(min-width: 48rem) 220px, 30vw'
              }
              isDecorative
              isEager
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** What changed, said in words: "מעבר מידה 50-56 ← 68". */
function Step({ label, from, to }: { label: string; from: string | null; to: string }) {
  return (
    <div className="flex items-center rounded-2xl bg-white px-3 py-1.5 ring-1 ring-inset ring-hero-line max-sm:flex-1 max-sm:flex-col max-sm:items-start sm:min-h-11 sm:gap-2.5 sm:rounded-full sm:px-4 sm:text-base">
      <dt className="font-medium max-sm:text-sm">{from ? `מעבר ${label}` : label}</dt>
      <dd className="flex items-center gap-1.5 font-display">
        {from && (
          <>
            <span className="ltr-nums text-ink-muted">{from}</span>
            <ArrowLeft className="size-4 text-brand" aria-label="ועכשיו" />
          </>
        )}
        <span className="ltr-nums font-bold text-brand">{to}</span>
      </dd>
    </div>
  );
}
