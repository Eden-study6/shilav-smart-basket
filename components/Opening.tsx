import { ArrowLeft } from 'lucide-react';
import { Garment } from '@/components/Garment';
import type { Journey } from '@/lib/journey';
import type { BasketItem } from '@/lib/types';

const MAX_LAID_OUT = 3;

/** The clothes that make the picture; packs of diapers and wipes only when alone. */
function laidOut(items: BasketItem[]) {
  const products = items
    .map((item) => item.product)
    .filter((product) => product.images.length > 0);
  const clothes = products.filter(
    (product) => product.category !== 'diapers' && product.category !== 'wipes',
  );
  return (clothes.length > 0 ? clothes : products).slice(0, MAX_LAID_OUT);
}

/** The feeling first: the child grew, and what he needs is already laid out. */
export function Opening({ journey, items }: { journey: Journey; items: BasketItem[] }) {
  const products = laidOut(items);
  return (
    <section
      aria-labelledby="opening-title"
      className="grid items-center gap-x-12 gap-y-4 pt-2 md:grid-cols-[1.05fr_1fr]"
    >
      <div className="contents md:block">
        <h1
          id="opening-title"
          className="text-[2.125rem] font-normal leading-[1.12] sm:text-5xl lg:text-[3.375rem] lg:leading-[1.08]"
        >
          <span className="block">{journey.title[0]}</span>
          <span className="block">{journey.title[1]}</span>
        </h1>
        <div className="max-md:order-last">
          <p className="max-w-[34rem] text-base leading-relaxed sm:text-lg md:mt-5">
            {journey.headline}
          </p>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-base md:mt-6 md:text-lg">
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

function Step({ label, from, to }: { label: string; from: string | null; to: string }) {
  return (
    <div className="flex items-center gap-2">
      <dt className={from ? 'sr-only' : 'text-ink-muted'}>{label}</dt>
      <dd className="flex items-center gap-2">
        {from && (
          <>
            <span className="ltr-nums text-ink-muted">{from}</span>
            <ArrowLeft className="size-4 text-brand" aria-label="ועכשיו" />
          </>
        )}
        <span className="ltr-nums font-display font-medium text-brand">{to}</span>
      </dd>
    </div>
  );
}
