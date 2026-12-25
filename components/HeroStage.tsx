'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { BasketItem } from '@/lib/types';
import { useMotion } from '@/lib/useMotion';

const MAX_PHOTOS = 6;
const HOLD_MS = 3600;

type Place = 'front' | 'next' | 'previous' | 'hidden';

function placeOf(index: number, active: number, count: number): Place {
  const offset = (index - active + count) % count;
  if (offset === 0) return 'front';
  if (offset === 1) return 'next';
  return offset === count - 1 ? 'previous' : 'hidden';
}

/**
 * The basket's own photos in arched frames, one in front and two standing behind it,
 * changing places slowly. Decorative: every product is listed below with its details.
 */
export function HeroStage({ items }: { items: BasketItem[] }) {
  const photographed = items
    .map((item) => item.product)
    .filter((product) => product.images.length > 0);
  // Clothes and toys make the picture; packs of diapers and wipes only when alone.
  const pretty = photographed.filter(
    (product) => product.category !== 'diapers' && product.category !== 'wipes',
  );
  const products = (pretty.length > 0 ? pretty : photographed).slice(0, MAX_PHOTOS);
  const count = products.length;

  const isMoving = useMotion();
  const stage = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const element = stage.current;
    if (!element || !isMoving || count < 2) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => setTurn((now) => now + 1), HOLD_MS);
    });
    observer.observe(element);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [count, isMoving]);

  return (
    <div ref={stage} className="gallery" aria-hidden>
      {products.map((product, index) => (
        <span
          key={product.id}
          className="gallery-frame"
          data-place={placeOf(index, turn % count, count)}
        >
          <Image
            src={product.images[0]}
            alt=""
            fill
            sizes="(min-width: 48rem) 200px, 90px"
            loading="eager"
            draggable={false}
            className="object-cover"
          />
        </span>
      ))}
    </div>
  );
}
