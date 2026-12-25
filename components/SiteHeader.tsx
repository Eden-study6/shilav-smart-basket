'use client';

import { cn } from '@/lib/utils';

export type AppView = 'basket' | 'catalog' | 'admin';

const TABS: Array<{ view: AppView; label: string }> = [
  { view: 'basket', label: 'הסל החכם' },
  { view: 'catalog', label: 'כל המוצרים' },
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
    <header>
      <p className="bg-brand px-4 py-2.5 text-center text-sm font-bold text-white">
        הדגמה פנימית, לא האתר הרשמי של שילב
      </p>
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 pt-5 text-center">
          <p className="text-3xl font-bold leading-none text-brand">שילב</p>
          <p className="mt-1.5 text-sm text-ink-muted">הסל החכם</p>
          <nav aria-label="ניווט ראשי" className="mt-3 flex justify-center gap-2 sm:gap-8">
            {TABS.map(({ view, label }) => {
              const isActive = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onChangeView(view)}
                  className={cn(
                    'flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-base transition-colors',
                    isActive
                      ? 'border-brand font-bold text-brand'
                      : 'border-transparent hover:text-brand',
                  )}
                >
                  {label}
                  {view === 'admin' && pendingCount > 0 && (
                    <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                      {pendingCount}
                      <span className="sr-only"> ממתינים לאישור</span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
