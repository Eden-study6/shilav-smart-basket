'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { AdminLogin } from '@/components/AdminLogin';
import type { ChatMessage } from '@/components/BasketChat';
import { ParentBasketView } from '@/components/ParentBasketView';
import { SiteHeader, type AppView } from '@/components/SiteHeader';
import {
  EMPTY_MEMORY,
  addFromChat,
  handleChatMessage,
  type ChatMemory,
  type ChatProduct,
} from '@/lib/basketChat';
import {
  approveCampaign,
  detectAllCampaigns,
  editCampaignCopy,
  markCampaignSent,
  rejectCampaign,
} from '@/lib/campaignEngine';
import {
  generateBasket,
  removeItem,
  replaceItem,
  selectItemVariant,
  setItemQuantity,
  updateBasketSizes,
} from '@/lib/engine';
import type { Promotion } from '@/lib/promotions';
import { nothingSaved, restoreBasket, saveBasket, savedAtLoad } from '@/lib/savedBasket';
import type {
  Campaign,
  CampaignCopy,
  CustomerProfile,
  GeneratedBasket,
  Product,
  ProductCategory,
  SizeCode,
} from '@/lib/types';
import { cn } from '@/lib/utils';

const ADDED_NOTICE_MS = 6_000;
const neverChanges = () => () => {};

/** Recorded on every campaign decision in the audit trail. */
const REVIEWER = 'מנהלת שיווק (הדגמה)';

interface SmartBasketAppProps {
  /** Live products the engine may recommend. */
  catalog: Product[];
  customers: CustomerProfile[];
  promotions: Promotion[];
  /** Request time, so server and client build the same basket. */
  nowIso: string;
  fetchedAt: string;
  failedCategories: ProductCategory[];
}

export function SmartBasketApp({
  catalog,
  customers,
  promotions,
  nowIso,
  fetchedAt,
  failedCategories,
}: SmartBasketAppProps) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [activeView, setActiveView] = useState<AppView>('basket');
  /** Kept in memory only, so the password is asked again after a reload. */
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeCustomerId, setActiveCustomerId] = useState(customers[0].id);

  /**
   * Parent edits layer over the engine output, per child. `null` means back to the
   * recommendation; a missing entry means untouched in this visit.
   */
  const [edits, setEdits] = useState<Record<string, GeneratedBasket | null | undefined>>({});
  /** Basket as it was before the last removal, for undo. */
  const [removal, setRemoval] = useState<{ name: string; before: GeneratedBasket } | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatMemory, setChatMemory] = useState<ChatMemory>(EMPTY_MEMORY);
  const [campaigns, setCampaigns] = useState<Campaign[]>(() =>
    detectAllCampaigns({ now: new Date(nowIso), customers, catalog }),
  );
  /** Part of the store may arrive on a second try; proposals nobody touched follow it. */
  const [detectedFrom, setDetectedFrom] = useState(catalog);
  if (detectedFrom !== catalog) {
    setDetectedFrom(catalog);
    if (campaigns.every((campaign) => campaign.audit.length === 1)) {
      setCampaigns(detectAllCampaigns({ now, customers, catalog }));
    }
  }
  const [adminNotice, setAdminNotice] = useState<{
    campaignId: string;
    text: string;
    ok: boolean;
  } | null>(null);

  const customer = customers.find((profile) => profile.id === activeCustomerId) ?? customers[0];
  const baseBasket = useMemo(
    () => generateBasket(customer, { now, catalog }),
    [customer, now, catalog],
  );
  const saved = useSyncExternalStore(neverChanges, savedAtLoad, nothingSaved);
  const restored = useMemo(
    // A half-loaded store would make saved products look sold out.
    () =>
      failedCategories.length > 0
        ? null
        : restoreBasket(saved[customer.id], baseBasket, catalog, now),
    [saved, customer.id, baseBasket, catalog, now, failedCategories.length],
  );
  const edited = edits[customer.id];
  const basket =
    edited === undefined ? (restored?.basket ?? baseBasket) : (edited ?? baseBasket);
  const [added, setAdded] = useState<{ name: string } | null>(null);

  /** Basket before the parent began trying sizes, so no size change is lossy. */
  const [sizeOrigin, setSizeOrigin] = useState<GeneratedBasket | null>(null);
  const [sizeNotice, setSizeNotice] = useState<string | null>(null);

  /** Every edit but a removal makes the old undo point stale. */
  const forgetSteps = () => {
    setRemoval(null);
    setSizeOrigin(null);
    setSizeNotice(null);
    setAdded(null);
    setChatMemory((memory) => ({ ...memory, before: null }));
  };
  const keepBasket = (next: GeneratedBasket | null) => {
    setEdits((all) => ({ ...all, [customer.id]: next }));
    saveBasket(customer.id, next);
  };
  const applyBasket = (next: GeneratedBasket | null) => {
    keepBasket(next);
    forgetSteps();
  };

  const selectCustomer = (id: string) => {
    setActiveCustomerId(id);
    forgetSteps(); // each child keeps the basket as the parent left it
    setMessages([]);
    setChatMemory(EMPTY_MEMORY);
  };

  const say = (...added: Array<Omit<ChatMessage, 'id'>>) =>
    setMessages((current) => [
      ...current,
      ...added.map((message, index) => ({ ...message, id: current.length + index })),
    ]);

  const sendChat = (text: string) => {
    const reply = handleChatMessage(
      text,
      { basket, catalog, gender: customer.babyGender },
      chatMemory,
    );
    if (reply.basket !== basket) applyBasket(reply.basket);
    setChatMemory(reply.memory);
    say(
      { from: 'parent', text },
      { from: 'basket', text: reply.text, products: reply.products, link: reply.link },
    );
  };

  const addOption = (option: ChatProduct) => {
    applyBasket(addFromChat(basket, option));
    say({ from: 'basket', text: `הוספתי לסל את ${option.product.name}.` });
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
    setAdminNotice({ campaignId, text: result.message, ok: result.ok });
    setCampaigns((current) =>
      current.map((campaign) => (campaign.id === campaignId ? result.campaign : campaign)),
    );
  };

  return (
    <div
      className={cn(
        'flex flex-1 flex-col overflow-x-clip',
        activeView === 'basket' && 'ground',
      )}
    >
      {activeView === 'basket' && basket.items.length > 0 && (
        <a
          href="#basket-summary"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:font-bold focus:text-brand"
        >
          ישר לסיכום ולתשלום
        </a>
      )}
      <SiteHeader
        activeView={activeView}
        onChangeView={setActiveView}
        pendingCount={
          isAdmin
            ? campaigns.filter((campaign) => campaign.status === 'pending_approval').length
            : 0
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-3">
        {activeView === 'basket' && (
          <ParentBasketView
            basket={basket}
            customer={customer}
            customers={customers}
            onSelectCustomer={selectCustomer}
            onApplySize={(size: SizeCode) => {
              if (size === basket.targetSize) return;
              const origin = sizeOrigin ?? basket;
              const isBack = size === origin.targetSize;
              const result = isBack
                ? { basket: origin, message: 'חזרנו למידה הקודמת, עם כל הפריטים שהיו בסל.' }
                : updateBasketSizes(origin, size, catalog);
              applyBasket(result.basket === baseBasket ? null : result.basket);
              setSizeOrigin(isBack ? null : origin);
              setSizeNotice(result.message);
            }}
            onSelectVariant={(productId, variant) =>
              applyBasket(selectItemVariant(basket, productId, variant))
            }
            onChangeQuantity={(productId, quantity) =>
              applyBasket(setItemQuantity(basket, productId, quantity))
            }
            onReplaceItem={(productId, product) =>
              applyBasket(replaceItem(basket, productId, product))
            }
            onRemoveItem={(item) => {
              setRemoval({ name: item.product.name, before: basket });
              keepBasket(removeItem(basket, item.product.id));
              setSizeOrigin(null);
              setSizeNotice(null);
              setAdded(null);
            }}
            removedName={removal?.name ?? null}
            onUndoRemove={() => removal && applyBasket(removal.before)}
            catalog={catalog}
            now={now}
            messages={messages}
            onSendChat={sendChat}
            onAddOption={addOption}
            promotions={promotions}
            onAddDeal={(deal) => {
              applyBasket(addFromChat(basket, { ...deal, state: 'option' }));
              const notice = { name: deal.product.name };
              setAdded(notice);
              setTimeout(
                () => setAdded((shown) => (shown === notice ? null : shown)),
                ADDED_NOTICE_MS,
              );
            }}
            addedName={added?.name ?? null}
            goneNames={edited === undefined ? (restored?.gone ?? []) : []}
            onReset={() => {
              applyBasket(null);
              say({ from: 'basket', text: 'הסל חזר להמלצה המקורית.' });
            }}
            sizeNotice={sizeNotice}
            isEdited={basket !== baseBasket}
            fetchedAt={fetchedAt}
            failedCategories={failedCategories}
          />
        )}
        {activeView === 'admin' && !isAdmin && (
          <AdminLogin onSuccess={() => setIsAdmin(true)} />
        )}
        {activeView === 'admin' && isAdmin && (
          <AdminDashboard
            campaigns={campaigns}
            catalog={catalog}
            customers={customers}
            now={now}
            promotions={promotions}
            notice={adminNotice}
            onOpenBasket={(id) => {
              if (id !== activeCustomerId) selectCustomer(id);
              setActiveView('basket');
              window.scrollTo(0, 0);
            }}
            onApprove={(id) =>
              runCampaignAction(id, (campaign) =>
                approveCampaign(campaign, REVIEWER, { catalog }),
              )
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

      <footer
        className={cn(
          'px-4 py-8 text-center text-sm',
          activeView === 'admin' ? 'bg-muted' : 'text-ink-muted',
        )}
      >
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
    </div>
  );
}
