import { Truck } from 'lucide-react';
import { DELIVERY_DAYS, FREE_SHIPPING_FROM } from '@/lib/shipping';
import { formatPrice } from '@/lib/utils';

/** Progress toward Shilav's real free-shipping threshold. */
export function ShippingBar({ total }: { total: number }) {
  const missing = FREE_SHIPPING_FROM - total;
  if (missing <= 0) {
    return (
      <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted" aria-live="polite">
        <Truck className="size-5 text-trust rtl:-scale-x-100" aria-hidden />
        <span>
          <strong className="text-trust">משלוח חינם עד הבית</strong>, עד {DELIVERY_DAYS} ימי
          עסקים
        </span>
      </p>
    );
  }
  const percent = (total / FREE_SHIPPING_FROM) * 100;
  return (
    <div className="mt-3 flex items-center gap-3 rounded-full bg-white py-2 pe-5 ps-2 ring-1 ring-line">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-trust-tint text-trust">
        <Truck className="size-5 rtl:-scale-x-100" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold" aria-live="polite">
          {`עוד ${formatPrice(missing)} והמשלוח עד הבית חינם`}
        </p>
        <span
          className="mt-1 block h-1.5 overflow-hidden rounded-full bg-trust-tint"
          aria-hidden
        >
          <span
            className="block h-full rounded-full bg-trust transition-[width] duration-500"
            style={{ width: `${percent}%` }}
          />
        </span>
      </div>
    </div>
  );
}
