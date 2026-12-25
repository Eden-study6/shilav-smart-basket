'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

/**
 * Cards in one row that slides from right to left. Swipe on touch, arrows with a
 * mouse. `newestId` brings a card that was just added at the end into view.
 */
export function CardRail({
  label,
  newestId = null,
  children,
}: {
  label: string;
  newestId?: string | null;
  children: ReactNode;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const seen = useRef(newestId);

  const slide = (direction: 1 | -1) => {
    const element = rail.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.75 });
  };

  useEffect(() => {
    if (newestId && newestId !== seen.current) {
      rail.current?.scrollTo({ left: -rail.current.scrollWidth });
    }
    seen.current = newestId;
  }, [newestId]);

  return (
    <div className="relative">
      <ul
        ref={rail}
        aria-label={label}
        className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto scroll-smooth px-5 py-3 motion-reduce:scroll-auto sm:-mx-8 sm:scroll-px-8 sm:gap-4 sm:px-8"
      >
        {children}
      </ul>
      <div className="mt-1 flex justify-between max-sm:hidden">
        <RailButton label={`${label}: חזרה ימינה`} onClick={() => slide(1)}>
          <ArrowRight className="size-5" aria-hidden />
        </RailButton>
        <RailButton label={`${label}: עוד בצד שמאל`} onClick={() => slide(-1)}>
          <ArrowLeft className="size-5" aria-hidden />
        </RailButton>
      </div>
    </div>
  );
}

function RailButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full bg-white text-brand transition-colors hover:bg-brand hover:text-white"
    >
      {children}
    </button>
  );
}
