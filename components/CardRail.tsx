'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Cards in one row that slides from right to left and runs off the edge of the window.
 * Swipe on touch, arrows with a mouse; an arrow shows only while there is more that way.
 * `newestId` brings a card that was just added at the end into view.
 */
export function CardRail({
  label,
  arrowsAt,
  newestId = null,
  children,
}: {
  label: string;
  /** Height of the arrows' centre, level with the middle of the photos. */
  arrowsAt: string;
  newestId?: string | null;
  children: ReactNode;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const seen = useRef(newestId);
  const [more, setMore] = useState({ before: false, after: false });

  const updateMore = useCallback(() => {
    const element = rail.current;
    if (!element) return;
    // In a right-to-left scroller the offset starts at 0 and goes negative.
    const offset = Math.abs(element.scrollLeft);
    const max = element.scrollWidth - element.clientWidth;
    setMore({ before: offset > 8, after: offset < max - 8 });
  }, []);

  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const observer = new ResizeObserver(updateMore);
    observer.observe(element);
    return () => observer.disconnect();
  }, [updateMore]);
  // Cards that come or go change the length without resizing the row itself.
  useEffect(updateMore, [children, updateMore]);

  const slide = (direction: 1 | -1) => {
    const element = rail.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.6 });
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
        onScroll={updateMore}
        aria-label={label}
        className="rail rail-in-column flex snap-x gap-4 scroll-smooth py-3 motion-reduce:scroll-auto sm:gap-6"
      >
        {children}
      </ul>
      <RailButton
        label={`${label}: חזרה ימינה`}
        isShown={more.before}
        top={arrowsAt}
        className="start-0 sm:-start-3"
        onClick={() => slide(1)}
      >
        <ArrowRight className="size-5" aria-hidden />
      </RailButton>
      <RailButton
        label={`${label}: עוד בצד שמאל`}
        isShown={more.after}
        top={arrowsAt}
        className="end-0 sm:-end-3"
        onClick={() => slide(-1)}
      >
        <ArrowLeft className="size-5" aria-hidden />
      </RailButton>
    </div>
  );
}

function RailButton({
  label,
  isShown,
  top,
  className,
  onClick,
  children,
}: {
  label: string;
  isShown: boolean;
  top: string;
  className: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!isShown}
      onClick={onClick}
      style={{ top }}
      className={cn(
        'absolute z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-brand shadow-[0_6px_16px_-6px_rgba(31,27,28,0.35)] ring-1 ring-control transition-[opacity,background-color] hover:bg-brand-tint disabled:pointer-events-none disabled:opacity-0 max-sm:hidden',
        className,
      )}
    >
      {children}
    </button>
  );
}
