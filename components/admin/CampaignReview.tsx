'use client';

import { useState } from 'react';
import { ArrowLeft, Check, Pencil, Send, TriangleAlert, X } from 'lucide-react';
import { KidPortrait } from '@/components/KidPortrait';
import { MessageEditor } from '@/components/admin/MessageEditor';
import { PhonePreview } from '@/components/admin/PhonePreview';
import { buildReviewSummary, renderCampaignMessage } from '@/lib/campaignEngine';
import type {
  Campaign,
  CampaignCopy,
  CustomerProfile,
  GeneratedBasket,
  Product,
} from '@/lib/types';
import { cn, formatRoundPrice, formatWhole } from '@/lib/utils';

export interface CampaignActions {
  onApprove: (campaignId: string) => void;
  onReject: (campaignId: string, reason: string) => void;
  onEdit: (campaignId: string, changes: Partial<CampaignCopy>) => void;
  onSend: (campaignId: string) => void;
}

interface CampaignReviewProps extends CampaignActions {
  campaign: Campaign;
  catalog: Product[];
  customers: CustomerProfile[];
  /** What each family would find behind the message. */
  baskets: Map<string, GeneratedBasket>;
  notice: { text: string; ok: boolean } | null;
  now: Date;
}

const REASONS = ['לא מתאים עכשיו', 'הנוסח לא מדויק', 'הקהל לא נכון'];

const AUDIT_TIME = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jerusalem',
});

/**
 * One proposal, laid out as the questions a marketing manager asks before saying
 * yes: who gets it, what it is worth, what it says. The phone shows the message
 * exactly as the chosen family would get it, and follows edits as they are typed.
 */
export function CampaignReview({
  campaign,
  catalog,
  customers,
  baskets,
  notice,
  now,
  onApprove,
  onReject,
  onEdit,
  onSend,
}: CampaignReviewProps) {
  const [recipientId, setRecipientId] = useState(campaign.targetCustomerIds[0]);
  const [draft, setDraft] = useState<CampaignCopy | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState('');

  const { blockers } = buildReviewSummary(campaign, catalog);
  const { audience, status } = campaign;
  const isPending = status === 'pending_approval';
  const copy = draft ?? campaign.copy;
  const recipients = customers.filter((customer) =>
    campaign.targetCustomerIds.includes(customer.id),
  );
  const recipient = recipients.find((customer) => customer.id === recipientId);
  const rows = new Map(
    campaign.evidence.lifecycleRows?.map((row) => [row.customerId, row] as const),
  );

  return (
    <>
      <article
        aria-label={campaign.segment.label}
        className="grid grid-cols-1 gap-8 rounded-panel bg-white p-5 sm:p-8 lg:grid-cols-[1fr_19rem] lg:gap-12"
      >
        <div className="min-w-0 space-y-8">
          <Steps status={status} />

          <section aria-labelledby="who-title">
            <h2 id="who-title" className="text-xl font-bold">
              מי יקבל
            </h2>
            <p className="mt-1 text-sm">בחרו משפחה כדי לראות את ההודעה שלה בטלפון.</p>
            <ul className="mt-3 space-y-2">
              {recipients.map((customer) => {
                const row = rows.get(customer.id);
                const isShown = customer.id === recipientId;
                return (
                  <li key={customer.id}>
                    <button
                      type="button"
                      aria-pressed={isShown}
                      onClick={() => setRecipientId(customer.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-full p-1.5 pe-5 text-start transition-colors',
                        isShown ? 'bg-mint' : 'bg-mist hover:bg-brand-tint',
                      )}
                    >
                      <span className="size-12 shrink-0 overflow-hidden rounded-full bg-white">
                        <KidPortrait customer={customer} />
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-base font-bold">{customer.babyName}</span>
                        <span className="block text-sm">{customer.name}</span>
                      </span>
                      {row && (
                        <span className="shrink-0 text-end text-sm leading-tight max-[359px]:text-xs">
                          {row.nextSize && (
                            <span className="flex items-center justify-end gap-1 font-bold">
                              <span className="ltr-nums">{row.currentSize}</span>
                              <ArrowLeft className="size-3.5 text-brand" aria-label="ואז" />
                              <span className="ltr-nums">{row.nextSize}</span>
                            </span>
                          )}
                          <span className="block">
                            {Math.floor(row.monthsSincePurchase)} חודשים בלי קנייה
                          </span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {rows.size === 0 && <p className="mt-3 text-base">{campaign.triggerReason}</p>}
          </section>

          <section aria-labelledby="worth-title">
            <h2 id="worth-title" className="text-xl font-bold">
              כמה זה שווה
            </h2>
            <dl className="mt-3 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-x-1.5 gap-y-3 text-center sm:gap-x-3">
              <Factor value={formatWhole(audience.estimatedReach)} label="הורים" />
              <Sign>×</Sign>
              <Factor
                value={`${Math.round(audience.assumedConversionRate * 100)}%`}
                label="יקנו"
              />
              <Sign>×</Sign>
              <Factor value={formatRoundPrice(audience.averageBasketValue)} label="סל ממוצע" />
              <div className="col-span-5 flex flex-wrap items-baseline justify-center gap-x-3 rounded-full bg-brand px-6 py-3 text-white">
                <dt className="text-base">מכירות צפויות</dt>
                <dd className="ltr-nums font-display text-2xl font-bold">
                  {formatRoundPrice(audience.projectedRevenue)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              הערכה לתכנון, לא נתוני אמת. מספר ההורים ואחוז הקונים הם הנחות, על בסיס{' '}
              {audience.matchedInSample} משפחות לדוגמה.
            </p>
          </section>

          <section aria-labelledby="message-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="message-title" className="text-xl font-bold">
                מה כתוב בהודעה
              </h2>
              {isPending && !draft && (
                <button
                  type="button"
                  onClick={() => setDraft(campaign.copy)}
                  className="flex min-h-11 items-center gap-2 rounded-full bg-sand px-5 text-sm font-bold transition-colors hover:bg-mint"
                >
                  <Pencil className="size-4" aria-hidden />
                  עריכה
                </button>
              )}
            </div>
            {draft ? (
              <MessageEditor
                draft={draft}
                onChange={setDraft}
                onCancel={() => setDraft(null)}
                onSave={() => {
                  onEdit(campaign.id, draft);
                  setDraft(null);
                }}
              />
            ) : (
              <p className="mt-3 whitespace-pre-line rounded-3xl rounded-ss-md bg-brand-tint px-5 py-4 text-base leading-relaxed">
                {recipient ? renderCampaignMessage(copy.message, recipient, now) : copy.message}
              </p>
            )}
          </section>

          <details>
            <summary className="inline-flex min-h-11 items-center text-sm font-bold text-brand">
              יומן פעולות ({campaign.audit.length})
            </summary>
            <ol className="mt-1 space-y-2 text-sm">
              {campaign.audit.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="flex flex-wrap gap-x-3">
                  <time dateTime={entry.at} className="ltr-nums text-ink-muted">
                    {AUDIT_TIME.format(new Date(entry.at))}
                  </time>
                  <span>
                    <strong>{entry.actor === 'system' ? 'המערכת' : entry.actor}:</strong>{' '}
                    {entry.note}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          {recipient && (
            <PhonePreview
              copy={copy}
              message={renderCampaignMessage(copy.message, recipient, now)}
              customer={recipient}
              basket={baskets.get(recipient.id)}
              sentAt={campaign.detectedAt}
            />
          )}
        </div>
      </article>

      <section
        aria-label="החלטה על הקמפיין"
        className="sticky bottom-3 z-30 mx-auto max-w-3xl rounded-[2rem] bg-white p-3 shadow-[0_12px_32px_-8px_rgba(146,31,52,0.35)] ring-1 ring-blush"
      >
        {blockers.length > 0 && (
          <p className="flex items-start gap-2 px-3 pb-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            {blockers.join(' ')}
          </p>
        )}

        {isPending && isRejecting ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onReject(campaign.id, reason);
              setIsRejecting(false);
            }}
          >
            <div className="flex flex-wrap items-center gap-2 px-1 pb-3">
              <span className="px-2 text-sm font-bold">למה לא?</span>
              {REASONS.map((label) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={reason === label}
                  onClick={() => setReason(label)}
                  className={cn(
                    'min-h-11 rounded-full px-4 text-sm transition-colors',
                    reason === label
                      ? 'bg-brand font-bold text-white'
                      : 'bg-sand hover:bg-mint',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                placeholder="או סיבה אחרת"
                aria-label="סיבת הדחייה"
                className="min-h-12 min-w-40 flex-1 rounded-full border border-control bg-white px-5 text-base"
              />
              <button
                type="submit"
                disabled={!reason.trim()}
                className="min-h-12 rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                דחיית הקמפיין
              </button>
              <button
                type="button"
                onClick={() => setIsRejecting(false)}
                className="min-h-12 rounded-full bg-sand px-5 text-sm font-bold hover:bg-mint"
              >
                ביטול
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="px-3 text-sm leading-snug">
              {notice ? (
                <span className={cn(!notice.ok && 'font-bold text-brand')}>{notice.text}</span>
              ) : draft ? (
                'יש עריכה פתוחה. שמרו או בטלו אותה לפני האישור.'
              ) : isPending ? (
                'שום הודעה לא יוצאת בלי אישור שלכם.'
              ) : status === 'approved' ? (
                'אושר. עכשיו אפשר לשלוח.'
              ) : status === 'sent' ? (
                'סומן כנשלח. בהדגמה לא יוצאת הודעה בפועל.'
              ) : (
                'הקמפיין נדחה ולא יישלח.'
              )}
            </p>
            {isPending && (
              <div className="grid shrink-0 grid-cols-[auto_1fr] gap-2">
                <button
                  type="button"
                  onClick={() => setIsRejecting(true)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-blush px-5 text-sm font-bold text-brand-dark transition-colors hover:bg-mint"
                >
                  <X className="size-4" aria-hidden />
                  דחייה
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(campaign.id)}
                  disabled={blockers.length > 0 || draft !== null}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                  אישור הקמפיין
                </button>
              </div>
            )}
            {status === 'approved' && (
              <button
                type="button"
                onClick={() => onSend(campaign.id)}
                className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              >
                <Send className="size-4 rtl:-scale-x-100" aria-hidden />
                שליחה ל-{recipients.length} משפחות (הדגמה)
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/** Where the campaign stands: proposed, approved, sent. */
function Steps({ status }: { status: Campaign['status'] }) {
  if (status === 'rejected') {
    return <p className="w-fit rounded-full bg-sand px-5 py-2 text-sm font-bold">נדחה</p>;
  }
  const done = { pending_approval: 0, approved: 1, sent: 2 }[status];
  return (
    <ol className="flex items-center" aria-label="שלבי הקמפיין">
      {['הצעה', 'אישור', 'שליחה'].map((label, index) => {
        const isDone = index <= done;
        return (
          <li
            key={label}
            aria-current={index === done ? 'step' : undefined}
            className={cn('flex items-center', index > 0 && 'flex-1')}
          >
            {index > 0 && (
              <span
                className={cn(
                  'mx-2 h-1.5 flex-1 rounded-full transition-colors duration-500 sm:mx-3',
                  isDone ? 'bg-brand' : 'bg-blush',
                )}
                aria-hidden
              />
            )}
            <span
              className={cn(
                'grid size-8 place-items-center rounded-full transition-colors duration-500',
                isDone ? 'size-ball bg-brand text-white' : 'bg-blush',
              )}
            >
              {isDone && <Check className="size-4" strokeWidth={3} aria-hidden />}
            </span>
            <span className={cn('ms-2 text-sm', isDone && 'font-bold')}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Factor({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse rounded-3xl bg-mist px-1 py-3">
      <dt className="text-sm">{label}</dt>
      <dd className="ltr-nums font-display text-lg font-bold sm:text-2xl">{value}</dd>
    </div>
  );
}

const Sign = ({ children }: { children: string }) => (
  <div aria-hidden className="text-xl text-brand">
    {children}
  </div>
);
