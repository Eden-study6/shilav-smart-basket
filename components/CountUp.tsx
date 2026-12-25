'use client';

import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '@/lib/utils';
import { useMotion } from '@/lib/useMotion';

const DURATION = 500;

/** A price that rolls to its new value. Screen readers only get the final one. */
export function CountUp({ value }: { value: number }) {
  const isMoving = useMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    let frame = 0;
    const begin = performance.now();
    const tick = (now: number) => {
      const progress = isMoving ? Math.min(1, (now - begin) / DURATION) : 1;
      const eased = 1 - (1 - progress) ** 3;
      const next = progress === 1 ? value : start + (value - start) * eased;
      from.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, isMoving]);

  return (
    <>
      <span aria-hidden>{formatPrice(shown)}</span>
      <span className="sr-only">{formatPrice(value)}</span>
    </>
  );
}
