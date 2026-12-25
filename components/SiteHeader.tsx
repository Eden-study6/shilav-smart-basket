'use client';

import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';

export type AppView = 'basket' | 'catalog' | 'admin';

const TABS: Array<{ view: AppView; label: string }> = [
  { view: 'basket', label: 'הסל שלי' },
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
      <p className="bg-brand px-4 py-2 text-center text-sm font-bold text-white">
        הדגמה פנימית, לא האתר הרשמי של שילב
      </p>
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 pt-5 sm:flex-row sm:justify-between">
        <Logo />
        <nav aria-label="ניווט ראשי" className="flex rounded-full bg-white p-1.5 ring-1 ring-line">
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
                  isActive ? 'bg-brand font-bold text-white' : 'hover:bg-brand-tint hover:text-brand',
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
        </nav>
      </div>
    </header>
  );
}
