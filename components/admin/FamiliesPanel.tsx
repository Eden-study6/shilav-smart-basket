import { ArrowLeft } from 'lucide-react';
import { KidPortrait } from '@/components/KidPortrait';
import { getLifecycleSignals } from '@/lib/campaignEngine';
import type { Campaign, CustomerProfile, GeneratedBasket } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

const PLANS: Record<Campaign['status'], (label: string) => string> = {
  pending_approval: (label) => `מחכה להחלטה: ${label}`,
  approved: (label) => `אושר, מחכה לשליחה: ${label}`,
  sent: (label) => `סומן כנשלח: ${label}`,
  rejected: (label) => `נדחה: ${label}`,
};

/** Every demo family: where the child is now, and whether a message is planned. */
export function FamiliesPanel({
  customers,
  campaigns,
  baskets,
  now,
  onOpenBasket,
}: {
  customers: CustomerProfile[];
  campaigns: Campaign[];
  baskets: Map<string, GeneratedBasket>;
  now: Date;
  onOpenBasket: (customerId: string) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {customers.map((customer) => {
        const signals = getLifecycleSignals(customer, now);
        const basket = baskets.get(customer.id);
        const campaign = campaigns.find((entry) =>
          entry.targetCustomerIds.includes(customer.id),
        );
        const plan = campaign
          ? PLANS[campaign.status](campaign.segment.label)
          : customer.marketingOptIn
            ? 'קנו לאחרונה, אין הודעה מתוכננת'
            : 'לא אישרו לקבל הודעות';
        const months = Math.floor(signals.monthsSincePurchase);
        return (
          <li key={customer.id} className="flex flex-col rounded-panel bg-white p-5">
            <div className="flex items-center gap-4">
              <span className="size-20 shrink-0 overflow-hidden rounded-full">
                <KidPortrait customer={customer} />
              </span>
              <div className="leading-tight">
                <h2 className="text-xl font-bold">{customer.babyName}</h2>
                <p className="mt-1 text-sm">{customer.babyAgeMonths} חודשים</p>
                <p className="text-sm">
                  {customer.name}, {customer.city}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <Row label="מידה">
                <span className="flex items-center gap-1">
                  <span className="ltr-nums">{signals.currentSize}</span>
                  {signals.nextSize && (
                    <>
                      <ArrowLeft className="size-3.5 text-brand" aria-label="ואז" />
                      <span className="ltr-nums">{signals.nextSize}</span>
                    </>
                  )}
                </span>
              </Row>
              <Row label="קנייה אחרונה">
                {months < 1 ? 'החודש' : months === 1 ? 'לפני חודש' : `לפני ${months} חודשים`}
              </Row>
              {basket && (
                <Row label="הסל שמחכה">
                  <span className="ltr-nums">{formatPrice(basket.totalPrice)}</span>
                </Row>
              )}
            </dl>
            <p
              className={cn(
                'mb-4 mt-4 rounded-2xl px-4 py-2.5 text-sm font-bold',
                campaign && campaign.status !== 'rejected' ? 'bg-mint' : 'bg-mist',
              )}
            >
              {plan}
            </p>
            <button
              type="button"
              onClick={() => onOpenBasket(customer.id)}
              className="mt-auto min-h-12 rounded-full bg-blush px-5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand hover:text-white"
            >
              לסל של {customer.babyName}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}
