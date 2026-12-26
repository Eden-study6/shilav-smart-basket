'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Plus, Send, X } from 'lucide-react';
import { ProductImage } from '@/components/ProductImage';
import { greeting, type ChatProduct, type ChatReply } from '@/lib/basketChat';
import type { GeneratedBasket } from '@/lib/types';
import { cn, formatPrice } from '@/lib/utils';

export interface ChatMessage {
  id: number;
  from: 'parent' | 'basket';
  text: string;
  products?: ChatProduct[];
  link?: ChatReply['link'];
}

const STARTERS = ['עוד שני זוגות מכנסיים', 'עוד חבילת חיתולים', 'תראו לי צעצועים'];
const FOLLOW_UPS = ['עוד אחד', 'בצבע אחר', 'משהו אחר', 'ביטול'];

/** Chat that searches the live catalog and changes the basket as asked. */
export function BasketChat({
  babyName,
  basket,
  messages,
  onSend,
  onAddOption,
  onClose,
}: {
  babyName: string;
  basket: GeneratedBasket;
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onAddOption: (option: ChatProduct) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const inBasket = new Set(basket.items.map((item) => item.product.id));
  const hasAdded = messages.at(-1)?.products?.some((entry) => entry.state === 'added');

  useEffect(() => {
    // Scroll the log only, never the page.
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages]);

  return (
    <section
      role="dialog"
      aria-labelledby="chat-title"
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="chat-in fixed inset-x-3 bottom-3 z-50 flex h-[min(34rem,85dvh)] flex-col overflow-hidden rounded-panel bg-white shadow-[0_24px_60px_-12px_rgba(143,21,54,0.5)] ring-1 ring-brand-tint sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-[25rem]"
    >
      <div className="flex items-center justify-between gap-3 bg-brand py-2.5 pe-3 ps-6 text-white">
        <h2 id="chat-title" className="text-lg font-bold">
          מה להוסיף לסל?
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירת הצ׳אט"
          className="grid size-11 place-items-center rounded-full hover:bg-brand-dark focus-visible:outline-white"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={log}
          role="log"
          aria-label="השיחה"
          tabIndex={0}
          className="absolute inset-0 space-y-3 overflow-y-auto px-5 py-4"
        >
          <Bubble from="basket">{greeting(babyName, basket)}</Bubble>
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              <Bubble from={message.from}>
                {message.text}
                {message.link && (
                  <a
                    href={message.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 block font-bold text-brand underline underline-offset-4"
                  >
                    {message.link.label}
                  </a>
                )}
              </Bubble>
              {message.products && message.products.length > 0 && (
                <ul className="space-y-2">
                  {message.products.map((option) => (
                    <ProductRow
                      key={option.product.id}
                      option={option}
                      isInBasket={inBasket.has(option.product.id)}
                      onAdd={() => onAddOption(option)}
                    />
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="flex gap-2 overflow-x-auto pb-3" role="group" aria-label="בקשות מוכנות">
          {(hasAdded ? FOLLOW_UPS : STARTERS).map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => onSend(phrase)}
              className="min-h-11 shrink-0 rounded-full bg-muted px-4 text-sm font-bold transition-colors hover:bg-brand-tint"
            >
              {phrase}
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim()) return;
            onSend(draft.trim());
            setDraft('');
          }}
          className="flex rounded-full border border-field bg-white p-1 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand"
        >
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="הודעה"
            placeholder="למשל: עוד שני זוגות מכנסיים"
            maxLength={300}
            autoComplete="off"
            className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent px-4 text-base outline-none"
          />
          <button
            type="submit"
            aria-label="שליחה"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white hover:bg-brand-dark"
          >
            <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          </button>
        </form>
      </div>
    </section>
  );
}

function Bubble({ from, children }: { from: ChatMessage['from']; children: React.ReactNode }) {
  const isParent = from === 'parent';
  return (
    <div
      className={cn(
        'w-fit max-w-[88%] rounded-3xl px-4 py-3 text-base leading-relaxed',
        isParent ? 'ms-auto rounded-ee-md bg-brand text-white' : 'rounded-es-md bg-deals',
      )}
    >
      <span className="sr-only">{isParent ? 'אתם: ' : 'הסל: '}</span>
      {children}
    </div>
  );
}

function ProductRow({
  option,
  isInBasket,
  onAdd,
}: {
  option: ChatProduct;
  isInBasket: boolean;
  onAdd: () => void;
}) {
  const { product, variant } = option;
  return (
    <li className="flex items-center gap-3 rounded-3xl p-2 pe-3 ring-1 ring-line">
      <span className="w-16 shrink-0 overflow-hidden rounded-2xl">
        <ProductImage product={product} />
      </span>
      <span className="min-w-0 flex-1 text-sm leading-snug">
        {product.name}
        <span className="mt-0.5 block">
          <span className="ltr-nums font-bold">
            {formatPrice(variant?.price ?? product.price)}
          </span>
          {variant?.size && (
            <span>
              , מידה <span className="ltr-nums">{variant.size}</span>
            </span>
          )}
        </span>
      </span>
      {isInBasket ? (
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold">
          <Check className="size-4" aria-hidden />
          בסל
        </span>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`הוספת ${product.name} לסל`}
          className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark"
        >
          <Plus className="size-4" aria-hidden />
          הוספה
        </button>
      )}
    </li>
  );
}
