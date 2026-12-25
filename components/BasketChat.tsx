'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Plus, Send } from 'lucide-react';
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
  isEdited,
  onReset,
}: {
  babyName: string;
  basket: GeneratedBasket;
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onAddOption: (option: ChatProduct) => void;
  isEdited: boolean;
  onReset: () => void;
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
      aria-labelledby="chat-title"
      className="flex h-[34rem] flex-col overflow-hidden rounded-panel bg-white md:h-auto md:min-h-[34rem]"
    >
      <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-6 sm:px-8">
        <h2 id="chat-title" className="text-xl font-bold">
          מה להוסיף לסל?
        </h2>
        {isEdited && (
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 text-sm font-bold text-brand underline underline-offset-4"
          >
            חזרה להמלצה המקורית
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={log}
          role="log"
          aria-label="השיחה"
          tabIndex={0}
          className="absolute inset-0 space-y-3 overflow-y-auto px-6 py-2 sm:px-8"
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

      <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6">
        <div className="flex gap-2 overflow-x-auto pb-3" role="group" aria-label="בקשות מוכנות">
          {(hasAdded ? FOLLOW_UPS : STARTERS).map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => onSend(phrase)}
              className="min-h-11 shrink-0 rounded-full bg-sand px-4 text-sm font-bold transition-colors hover:bg-blush"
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
          className="flex rounded-full border border-control bg-white p-1 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand"
        >
          <input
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
        isParent ? 'ms-auto rounded-ee-md bg-brand text-white' : 'rounded-es-md bg-brand-tint',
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
