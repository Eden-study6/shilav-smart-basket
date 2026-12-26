import { DELIVERY_DAYS, FREE_SHIPPING_FROM } from '@/lib/shipping';
import { formatPrice } from '@/lib/utils';

/** Progress toward Shilav's real free-shipping threshold. */
export function ShippingProgress({ total }: { total: number }) {
  const missing = FREE_SHIPPING_FROM - total;
  return (
    <div className="text-sm">
      <p>
        {missing <= 0 ? (
          <>
            <strong className="font-semibold text-trust">משלוח חינם עד הבית</strong>, עד{' '}
            {DELIVERY_DAYS} ימי עסקים
          </>
        ) : (
          `עוד ${formatPrice(missing)} והמשלוח עד הבית חינם`
        )}
      </p>
      {missing > 0 && (
        <span
          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-trust-tint"
          aria-hidden
        >
          <span
            className="block h-full rounded-full bg-trust transition-[width] duration-500"
            style={{ width: `${(total / FREE_SHIPPING_FROM) * 100}%` }}
          />
        </span>
      )}
    </div>
  );
}
