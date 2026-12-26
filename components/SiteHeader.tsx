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
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-3 px-4 pt-3 sm:pt-4">
        <Logo />
        <nav
          aria-label="ניווט ראשי"
          className="flex max-w-full rounded-[1.75rem] bg-white p-1 max-sm:flex-wrap ring-1 ring-line sm:p-1.5"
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
                  'flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-sm transition-colors sm:px-5 sm:text-base',
                  isActive
                    ? 'bg-brand font-bold text-white'
                    : 'hover:bg-deals hover:text-brand',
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
            className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-base transition-colors hover:bg-deals hover:text-brand sm:px-4"
          >
            <span className="max-sm:sr-only">לאתר שילב</span>
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </nav>
      </div>
    </header>
  );
}
