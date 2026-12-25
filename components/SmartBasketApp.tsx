'use client';

import { useMemo, useState } from 'react';
import { AdminDashboard } from '@/components/AdminDashboard';
import { CatalogView } from '@/components/CatalogView';
import { ParentBasketView, type BasketNotice } from '@/components/ParentBasketView';
import { SiteHeader, type AppView } from '@/components/SiteHeader';
import {
  approveCampaign,
  detectAllCampaigns,
  editCampaignCopy,
  markCampaignSent,
  rejectCampaign,
} from '@/lib/campaignEngine';
import {
  generateBasket,
  modifyBasketWithNaturalLanguage,
  removeItem,
  replaceItem,
  selectItemVariant,
  updateBasketSizes,
} from '@/lib/engine';
import type {
  Campaign,
  CampaignCopy,
  CustomerProfile,
  GeneratedBasket,
  Product,
  ProductCategory,
  SizeCode,
} from '@/lib/types';

/** Recorded on every campaign decision in the audit trail. */
const REVIEWER = 'מנהלת שיווק (הדגמה)';

interface SmartBasketAppProps {
  /** Live products the engine may recommend. */
  catalog: Product[];
  customers: CustomerProfile[];
  /** Request time, so server and client build the same basket. */
  nowIso: string;
  fetchedAt: string;
  failedCategories: ProductCategory[];
}

export function SmartBasketApp({
  catalog,
  customers,
  nowIso,
  fetchedAt,
  failedCategories,
}: SmartBasketAppProps) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [activeView, setActiveView] = useState<AppView>('basket');
  const [activeCustomerId, setActiveCustomerId] = useState(customers[0].id);

  /** Parent edits (size override, natural-language swaps) layer over the engine output. */
  const [editedBasket, setEditedBasket] = useState<GeneratedBasket | null>(null);
  /** Basket as it was before the last removal, for undo. */
  const [removal, setRemoval] = useState<{ name: string; before: GeneratedBasket } | null>(null);
  const [basketNotice, setBasketNotice] = useState<BasketNotice | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>(() =>
    detectAllCampaigns({ now: new Date(nowIso), customers, catalog }),
  );
  const [adminNotice, setAdminNotice] = useState<BasketNotice | null>(null);

  const customer = customers.find((profile) => profile.id === activeCustomerId) ?? customers[0];
  const baseBasket = useMemo(
    () => generateBasket(customer, { now, catalog }),
    [customer, now, catalog],
  );
  const basket = editedBasket ?? baseBasket;

  /** Every edit but a removal makes the old undo point stale. */
  const applyBasket = (next: GeneratedBasket | null) => {
    setEditedBasket(next);
    setRemoval(null);
  };

  const clearEdits = (notice: BasketNotice | null) => {
    applyBasket(null);
    setBasketNotice(notice);
  };

  /**
   * Apply a review action to one campaign and surface its message. The action runs
   * outside the state updater because updaters must be pure.
   */
  const runCampaignAction = (
    campaignId: string,
    action: (campaign: Campaign) => { campaign: Campaign; ok: boolean; message: string },
  ) => {
    const target = campaigns.find((campaign) => campaign.id === campaignId);
    if (!target) return;
    const result = action(target);
    setAdminNotice({ text: result.message, ok: result.ok });
    setCampaigns((current) =>
      current.map((campaign) => (campaign.id === campaignId ? result.campaign : campaign)),
    );
  };

  return (
    <>
      <SiteHeader
        activeView={activeView}
        onChangeView={setActiveView}
        pendingCount={
          campaigns.filter((campaign) => campaign.status === 'pending_approval').length
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-6">
        {activeView === 'basket' && (
          <ParentBasketView
            basket={basket}
            customer={customer}
            customers={customers}
            onSelectCustomer={(id) => {
              setActiveCustomerId(id);
              clearEdits(null);
            }}
            onApplySize={(size: SizeCode) => {
              const result = updateBasketSizes(basket, size, catalog);
              applyBasket(result.basket);
              setBasketNotice({ text: result.message, ok: true });
            }}
            onSelectVariant={(productId, variant) =>
              applyBasket(selectItemVariant(basket, productId, variant))
            }
            onReplaceItem={(productId, product) =>
              applyBasket(replaceItem(basket, productId, product))
            }
            onRemoveItem={(item) => {
              setRemoval({ name: item.product.name, before: basket });
              setEditedBasket(removeItem(basket, item.product.id));
            }}
            removedName={removal?.name ?? null}
            onUndoRemove={() => removal && applyBasket(removal.before)}
            fullCount={baseBasket.items.length}
            catalog={catalog}
            now={now}
            onNaturalLanguage={(query) => {
              const result = modifyBasketWithNaturalLanguage(basket, query, catalog);
              if (result.understood) applyBasket(result.basket);
              setBasketNotice({ text: result.message, ok: result.understood });
            }}
            onReset={() => clearEdits({ text: 'הסל חזר להמלצה המקורית.', ok: true })}
            notice={basketNotice}
            isEdited={editedBasket !== null}
            fetchedAt={fetchedAt}
            failedCategories={failedCategories}
          />
        )}
        {activeView === 'catalog' && <CatalogView />}
        {activeView === 'admin' && (
          <AdminDashboard
            campaigns={campaigns}
            catalog={catalog}
            customers={customers}
            now={now}
            reviewer={REVIEWER}
            notice={adminNotice}
            onApprove={(id) =>
              runCampaignAction(id, (campaign) => approveCampaign(campaign, REVIEWER, { catalog }))
            }
            onReject={(id, reason) =>
              runCampaignAction(id, (campaign) => rejectCampaign(campaign, REVIEWER, reason))
            }
            onEdit={(id, changes: Partial<CampaignCopy>) =>
              runCampaignAction(id, (campaign) => editCampaignCopy(campaign, changes, REVIEWER))
            }
            onSend={(id) =>
              runCampaignAction(id, (campaign) => markCampaignSent(campaign, REVIEWER))
            }
          />
        )}
      </main>

      <footer className="bg-sand px-4 py-8 text-center text-sm">
        הדגמה פנימית, לא האתר הרשמי של שילב. הפרופילים מדומים, והמוצרים נקראים בזמן אמת מ-
        <a
          href="https://www.shilav.co.il"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          shilav.co.il
        </a>
      </footer>
    </>
  );
}
