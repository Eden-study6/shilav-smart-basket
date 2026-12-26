'use client';

import { useRef } from 'react';
import type { CampaignCopy, CampaignWording } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Placeholders the engine fills in per family. */
const FIELDS: Array<[key: string, label: string]> = [
  ['parentName', 'שם ההורה'],
  ['babyName', 'שם הילד/ה'],
  ['nowAge', 'הגיל עכשיו'],
  ['ageMoment', 'משפט על הגיל'],
  ['seasonCare', 'איחול לעונה'],
  ['fromSize', 'המידה הקודמת'],
  ['toSize', 'המידה עכשיו'],
  ['fromSeason', 'העונה הקודמת'],
  ['toSeason', 'העונה עכשיו'],
  ['timeSincePurchase', 'זמן מהקנייה'],
];

const INPUT = 'w-full border border-field bg-white text-base';

export function MessageEditor({
  draft,
  wordings,
  onChange,
  onSave,
  onCancel,
}: {
  draft: CampaignCopy;
  wordings: CampaignWording[];
  onChange: (draft: CampaignCopy) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);

  /** Drop the field where the cursor is, and leave the cursor after it. */
  const insert = (key: string) => {
    const element = box.current;
    if (!element) return;
    const { selectionStart, selectionEnd } = element;
    const field = `{{${key}}}`;
    onChange({
      ...draft,
      message:
        draft.message.slice(0, selectionStart) + field + draft.message.slice(selectionEnd),
    });
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(selectionStart + field.length, selectionStart + field.length);
    });
  };

  return (
    <form
      className="mt-3 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      {wordings.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="נוסחים מוכנים"
        >
          {wordings.map((wording) => {
            const isUsed = wording.message === draft.message;
            return (
              <button
                key={wording.label}
                type="button"
                aria-pressed={isUsed}
                onClick={() => onChange({ ...draft, message: wording.message })}
                className={cn(
                  'min-h-11 rounded-full px-5 text-sm font-bold transition-colors',
                  isUsed
                    ? 'bg-brand text-white'
                    : 'bg-brand-tint text-brand hover:bg-brand-tint-hover',
                )}
              >
                {wording.label}
              </button>
            );
          })}
        </div>
      )}
      <div>
        <label htmlFor="copy-message" className="text-sm font-bold">
          תוכן ההודעה
        </label>
        <textarea
          id="copy-message"
          ref={box}
          value={draft.message}
          rows={6}
          required
          onChange={(event) => onChange({ ...draft, message: event.target.value })}
          className={`${INPUT} mt-1.5 rounded-3xl px-5 py-4 leading-relaxed`}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-sm">הוספת פרט אישי:</span>
          {FIELDS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => insert(key)}
              className="min-h-9 rounded-full bg-quiet-tint px-3.5 text-sm transition-colors hover:bg-brand-tint"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold">
          שם הקמפיין
          <input
            value={draft.title}
            required
            onChange={(event) => onChange({ ...draft, title: event.target.value })}
            className={`${INPUT} mt-1.5 min-h-12 rounded-full px-5 font-normal`}
          />
        </label>
        <label className="text-sm font-bold">
          טקסט הכפתור
          <input
            value={draft.ctaLabel}
            required
            onChange={(event) => onChange({ ...draft, ctaLabel: event.target.value })}
            className={`${INPUT} mt-1.5 min-h-12 rounded-full px-5 font-normal`}
          />
        </label>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          className="min-h-12 rounded-full bg-brand px-7 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          שמירת הנוסח
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-12 rounded-full bg-muted px-6 text-sm font-bold transition-colors hover:bg-quiet-tint"
        >
          ביטול
        </button>
      </div>
    </form>
  );
}
