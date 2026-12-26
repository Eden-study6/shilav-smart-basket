import type { Checkout } from '@/lib/useCheckout';
import { cn } from '@/lib/utils';

/** The one filled burgundy button, wherever the basket is ready to be bought. */
export function CheckoutButton({
  checkout,
  className,
}: {
  checkout: Checkout;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={checkout.start}
      disabled={checkout.isRunning}
      className={cn(
        'flex min-h-12 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold leading-tight text-white shadow-[0_10px_22px_-8px_rgba(143,21,54,0.6)] transition-[background-color,transform] hover:bg-brand-dark active:scale-[0.98] disabled:opacity-70 sm:px-6 sm:text-base',
        className,
      )}
    >
      {checkout.isRunning ? 'מכינים את הסל…' : 'הכול לסל ולתשלום בשילב'}
    </button>
  );
}
