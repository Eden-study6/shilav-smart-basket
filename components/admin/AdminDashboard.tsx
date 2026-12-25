'use client';

import { useMemo, useState } from 'react';
import { CampaignQueue } from '@/components/admin/CampaignQueue';
import { CampaignReview, type CampaignActions } from '@/components/admin/CampaignReview';
import { FamiliesPanel } from '@/components/admin/FamiliesPanel';
import { PromotionsPanel } from '@/components/admin/PromotionsPanel';
import { SiteOnPhone } from '@/components/admin/SiteOnPhone';
import { generateBasket, getCurrentSeason } from '@/lib/engine';
import type { Promotion } from '@/lib/promotions';
import type { Campaign, CustomerProfile, GeneratedBasket, Product } from '@/lib/types';
import { cn, formatRoundPrice } from '@/lib/utils';

type Tab = 'campaigns' | 'families' | 'promotions' | 'phone';

interface AdminDashboardProps extends CampaignActions {
  campaigns: Campaign[];
  /** Live catalog, for the baskets the messages lead to. */
  catalog: Product[];
  customers: CustomerProfile[];
  promotions: Promotion[];
  /** Result of the last action on a campaign. */
  notice: { campaignId: string; text: string; ok: boolean } | null;
  onOpenBasket: (customerId: string) => void;
  now: Date;
}

/**
 * Marketing console. Every campaign arrives as a proposal and needs a person to
 * approve it and then send it; nothing here dispatches on its own.
 */
export function AdminDashboard({
  campaigns,
  catalog,
  customers,
  promotions,
  notice,
  onOpenBasket,
  now,
  ...actions
}: AdminDashboardProps) {
  const [tab, setTab] = useState<Tab>('campaigns');
  const [selectedId, setSelectedId] = useState<string | null>(campaigns[0]?.id ?? null);
  const selected = campaigns.find((campaign) => campaign.id === selectedId);

  const baskets = useMemo(
    () =>
      new Map<string, GeneratedBasket>(
        customers.map((customer) => [customer.id, generateBasket(customer, { now, catalog })]),
      ),
    [customers, now, catalog],
  );

  const count = (status: Campaign['status']) =>
    campaigns.filter((campaign) => campaign.status === status).length;
  const potential = campaigns
    .filter((campaign) => campaign.status !== 'rejected')
    .reduce((sum, campaign) => sum + campaign.audience.projectedRevenue, 0);

  return (
    <div className="space-y-6" data-season={getCurrentSeason(now)}>
      <section className="grid items-center gap-x-10 gap-y-5 rounded-panel bg-rose px-6 py-6 sm:px-10 md:grid-cols-[1.2fr_1fr] md:py-8">
        <div>
          <h1 className="text-3xl font-bold leading-[1.1] sm:text-5xl">הם גדלים כל כך מהר</h1>
          <p className="mt-3 max-w-md text-base leading-relaxed sm:text-lg">
            מידה חדשה, עונה חדשה, וארון שמחכה להתחדש. כאן רואים מי גדל מאז הקנייה האחרונה,
            ובוחרים איך לספר על זה להורים.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Tally value={count('pending_approval')} label="מחכים להחלטה" isStrong />
          <Tally value={count('approved')} label="אושרו" />
          <Tally value={count('sent')} label="נשלחו" />
          {potential > 0 && (
            <p className="col-span-3 mt-2 text-base">
              פוטנציאל מכירות{' '}
              <strong className="ltr-nums font-display text-xl text-brand-dark">
                {formatRoundPrice(potential)}
              </strong>{' '}
              <span className="text-sm">(הערכה)</span>
            </p>
          )}
        </div>
      </section>

      <div
        role="tablist"
        aria-label="אזורי הניהול"
        className="flex w-fit rounded-full bg-white p-1.5 ring-1 ring-line"
      >
        {(
          [
            ['campaigns', 'קמפיינים'],
            ['families', 'משפחות'],
            ['promotions', 'מבצעים'],
            ['phone', 'בטלפון'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls="admin-panel"
            onClick={() => setTab(id)}
            className={cn(
              'min-h-11 rounded-full px-3 text-sm transition-colors sm:px-6 sm:text-base',
              tab === id ? 'bg-brand font-bold text-white' : 'hover:bg-brand-tint',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'phone' ? (
          <SiteOnPhone />
        ) : tab === 'promotions' ? (
          <PromotionsPanel
            promotions={promotions}
            customers={customers}
            baskets={baskets}
            catalog={catalog}
            now={now}
            onOpenBasket={onOpenBasket}
          />
        ) : tab === 'families' ? (
          <FamiliesPanel
            customers={customers}
            campaigns={campaigns}
            baskets={baskets}
            now={now}
            onOpenBasket={onOpenBasket}
          />
        ) : selected ? (
          <div className="space-y-4">
            <CampaignQueue
              campaigns={campaigns}
              customers={customers}
              selectedId={selected.id}
              onSelect={setSelectedId}
            />
            <CampaignReview
              key={selected.id}
              campaign={selected}
              catalog={catalog}
              customers={customers}
              baskets={baskets}
              notice={notice?.campaignId === selected.id ? notice : null}
              now={now}
              {...actions}
            />
          </div>
        ) : (
          <p className="rounded-panel bg-white ring-1 ring-line p-10 text-center text-base">
            אין כרגע הצעות. מאז הקנייה האחרונה אף ילד לא עלה מידה והעונה לא התחלפה.
          </p>
        )}
      </div>
    </div>
  );
}

function Tally({
  value,
  label,
  isStrong = false,
}: {
  value: number;
  label: string;
  isStrong?: boolean;
}) {
  return (
    <div>
      <span
        className={cn(
          'size-ball mx-auto grid size-16 place-items-center rounded-full font-display text-2xl font-bold sm:size-20 sm:text-3xl',
          isStrong && value > 0 ? 'bg-brand text-white' : 'bg-white',
        )}
      >
        {value}
      </span>
      <span className="mt-2 block text-sm font-bold">{label}</span>
    </div>
  );
}
