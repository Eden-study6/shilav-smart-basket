'use client';

import { ExternalLink } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';

export type AppView = 'basket' | 'admin';

const TABS: Array<{ view: AppView; label: string }> = [
  { view: 'basket', label: 'הסל שלי' },
  { view: 'admin', label: 'ניהול' },
];

export function SiteHeader({
  activeView,
  onChangeView,
  pendingCount,
}: {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  /** Campaigns awaiting a human decision, badged on the admin link. */
  pendingCount: number;
}) {
  return (
    <header className="border-t-8 border-brand">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 pt-4 sm:flex-row sm:justify-between">
        <Logo />
        <nav
          aria-label="ניווט ראשי"
          className="flex rounded-full bg-white p-1.5 ring-1 ring-line"
        >
          {TABS.map(({ view, label }) => {
            const isActive = activeView === view;
            return (
              <button
                key={view}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChangeView(view)}
                className={cn(
                  'flex min-h-11 items-center gap-1.5 rounded-full px-4 text-base transition-colors sm:px-5',
                  isActive
                    ? 'bg-brand font-bold text-white'
                    : 'hover:bg-brand-tint hover:text-brand',
                )}
              >
                {label}
                {view === 'admin' && pendingCount > 0 && (
                  <span
                    className={cn(
                      'grid size-5 place-items-center rounded-full text-xs font-bold',
                      isActive ? 'bg-white text-brand' : 'bg-brand text-white',
                    )}
                  >
                    {pendingCount}
                    <span className="sr-only"> ממתינים לאישור</span>
                  </span>
                )}
              </button>
            );
          })}
          <a
            href="https://www.shilav.co.il"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-1.5 rounded-full px-4 text-base transition-colors hover:bg-brand-tint hover:text-brand"
          >
            לאתר שילב
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </nav>
      </div>
    </header>
  );
}
