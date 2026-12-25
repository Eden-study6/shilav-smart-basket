import { KidPortrait } from '@/components/KidPortrait';
import { STATUS_META, TYPE_META } from '@/components/admin/campaignMeta';
import type { Campaign, CustomerProfile } from '@/lib/types';
import { cn, formatRoundPrice } from '@/lib/utils';

/** One card per proposal; the chosen one opens below. */
export function CampaignQueue({
  campaigns,
  customers,
  selectedId,
  onSelect,
}: {
  campaigns: Campaign[];
  customers: CustomerProfile[];
  selectedId: string;
  onSelect: (campaignId: string) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="הצעות">
      {campaigns.map((campaign) => {
        const { icon: Icon, tone } = TYPE_META[campaign.type];
        const status = STATUS_META[campaign.status];
        const isSelected = campaign.id === selectedId;
        const targets = customers.filter((customer) =>
          campaign.targetCustomerIds.includes(customer.id),
        );
        return (
          <li key={campaign.id}>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(campaign.id)}
              className={cn(
                'flex h-full w-full items-center gap-4 rounded-card bg-white p-4 text-start transition-shadow',
                isSelected
                  ? 'shadow-[0_14px_30px_-14px_rgba(139,21,56,0.45)] ring-2 ring-brand'
                  : 'ring-1 ring-line hover:ring-brand',
              )}
            >
              <span
                className={cn(
                  'size-ball grid size-14 shrink-0 place-items-center rounded-full',
                  tone,
                )}
              >
                <Icon className="size-6 text-brand" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-bold leading-snug">
                  {campaign.segment.label}
                </span>
                <span className="mt-1.5 flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-bold',
                      status.className,
                    )}
                  >
                    {status.label}
                  </span>
                  <span className="ltr-nums text-sm font-bold">
                    {formatRoundPrice(campaign.audience.projectedRevenue)}
                  </span>
                </span>
                <span className="mt-2 flex -space-x-1 space-x-reverse" aria-hidden>
                  {targets.map((customer) => (
                    <span
                      key={customer.id}
                      className="size-8 overflow-hidden rounded-full ring-2 ring-white"
                    >
                      <KidPortrait customer={customer} />
                    </span>
                  ))}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
