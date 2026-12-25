import Image from 'next/image';
import { Check } from 'lucide-react';
import type { CampaignCopy, CustomerProfile, GeneratedBasket } from '@/lib/types';
import { formatPrice } from '@/lib/utils';

/** The zone is fixed so the time does not depend on where the page is rendered. */
const CHAT_TIME = new Intl.DateTimeFormat('he-IL', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jerusalem',
});

const MAX_PHOTOS = 4;

/**
 * The message as one family would get it on WhatsApp, with the real products of
 * their basket. An illustration only: nothing in it can be pressed.
 */
export function PhonePreview({
  copy,
  message,
  customer,
  basket,
  sentAt,
}: {
  copy: CampaignCopy;
  message: string;
  customer: CustomerProfile;
  basket: GeneratedBasket | undefined;
  sentAt: string;
}) {
  const photos = (basket?.items ?? [])
    .filter((item) => item.product.images.length > 0)
    .slice(0, MAX_PHOTOS);

  return (
    <figure className="mx-auto w-full max-w-[19rem]">
      <div className="phone rounded-[2.75rem] bg-[#33343a] p-2.5">
        <div className="overflow-hidden rounded-[2.2rem] bg-[#ece5dd]">
          <div className="flex items-center gap-3 bg-[#075e54] px-5 pb-3 pt-5 text-white">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white font-display text-lg font-bold text-brand">
              ש
            </span>
            <span className="leading-tight">
              <span className="block text-base font-bold">שילב</span>
              <span className="block text-xs">חשבון עסקי</span>
            </span>
          </div>

          <div className="min-h-[24rem] px-3 py-4">
            <div
              key={customer.id}
              className="chat-in me-5 overflow-hidden rounded-2xl rounded-ss-sm bg-white"
            >
              {photos.length > 0 && (
                <div className="grid grid-cols-2 gap-0.5 bg-white p-1">
                  {photos.map(({ product }) => (
                    <span
                      key={product.id}
                      className="relative block aspect-square overflow-hidden rounded-xl bg-mist"
                    >
                      <Image
                        src={product.images[0]}
                        alt={product.name}
                        fill
                        sizes="130px"
                        className="object-cover"
                      />
                    </span>
                  ))}
                </div>
              )}
              <div className="px-3 pb-2 pt-1.5 text-[#111b21]">
                {basket && basket.items.length > 0 && (
                  <p className="text-sm font-bold">
                    הסל של {customer.babyName}: {basket.items.length} מוצרים,{' '}
                    <span className="ltr-nums">{formatPrice(basket.totalPrice)}</span>
                  </p>
                )}
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{message}</p>
                {copy.discountPercent > 0 && (
                  <p className="mt-1 text-sm font-bold text-[#075e54]">
                    <span className="ltr-nums">{copy.discountPercent}%</span> הנחה על הסל
                  </p>
                )}
                <p className="mt-1 flex items-center justify-end gap-1 text-xs text-[#5b6b75]">
                  <span className="ltr-nums">{CHAT_TIME.format(new Date(sentAt))}</span>
                  <Check className="size-3" aria-hidden />
                </p>
              </div>
              <p className="border-t border-[#e9edef] py-3 text-center text-sm font-bold text-[#00699b]">
                {copy.ctaLabel}
              </p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm">
        כך ההודעה נראית אצל {customer.name}
      </figcaption>
    </figure>
  );
}
