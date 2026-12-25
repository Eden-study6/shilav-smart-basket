'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { KidPortrait } from '@/components/KidPortrait';
import { NameBlocks } from '@/components/NameBlocks';
import type { BasketItem, CustomerProfile } from '@/lib/types';
import { useMotion } from '@/lib/useMotion';

const MAX_PRODUCTS = 8;
const RADIUS = 38; // percent of the stage width
const CRUISE = 0.00022; // radians per millisecond

/** Place on a tilted ring: near items sit lower and larger, far ones pass behind. */
function placeOnRing(angle: number): string {
  const x = Math.sin(angle) * RADIUS;
  const z = Math.cos(angle) * RADIUS;
  return `translate(-50%, -50%) translate3d(${x.toFixed(2)}cqw, ${(z * 0.36).toFixed(2)}cqw, ${z.toFixed(2)}cqw)`;
}

/**
 * The child in the middle with the basket's live products orbiting in 3D. It turns
 * slowly by itself and can be spun by dragging.
 */
export function HeroStage({
  customer,
  items,
}: {
  customer: CustomerProfile;
  items: BasketItem[];
}) {
  const products = items
    .map((item) => item.product)
    .filter((product) => product.images.length > 0)
    .slice(0, MAX_PRODUCTS);
  const count = products.length;
  const isMoving = useMotion();
  const stage = useRef<HTMLDivElement>(null);
  const spin = useRef({ angle: 0, speed: CRUISE, dragX: null as number | null });

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const discs = [...element.querySelectorAll<HTMLElement>('[data-orbit]')];
    const place = () =>
      discs.forEach((disc, index) => {
        disc.style.transform = placeOnRing(spin.current.angle + (index / count) * Math.PI * 2);
      });
    place();

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const elapsed = last ? Math.min(now - last, 50) : 0;
      last = now;
      const state = spin.current;
      if (state.dragX === null) {
        // A fling eases back to the slow cruise.
        state.speed += (CRUISE - state.speed) * Math.min(1, elapsed / 700);
        state.angle += state.speed * elapsed;
      }
      place();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame || !isMoving) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // No work while the scene is off screen.
    const observer = new IntersectionObserver(([entry]) =>
      entry.isIntersecting ? start() : stop(),
    );
    observer.observe(element);

    const down = (event: PointerEvent) => {
      spin.current.dragX = event.clientX;
      element.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      const state = spin.current;
      if (state.dragX === null) return;
      const turn = (event.clientX - state.dragX) * 0.009;
      state.dragX = event.clientX;
      state.angle += turn;
      state.speed = turn / 16;
      place();
    };
    const up = () => {
      spin.current.dragX = null;
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);

    return () => {
      stop();
      observer.disconnect();
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
    };
  }, [count, isMoving, products.map((product) => product.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto w-full max-w-md">
      <div ref={stage} className="hero-stage">
        <div className="hero-ring">
          <span className="hero-shadow" aria-hidden />
          <span className="hero-kid">
            <KidPortrait customer={customer} isLabelled />
          </span>
          {products.map((product, index) => (
            <span
              key={product.id}
              data-orbit
              aria-hidden
              className="hero-disc"
              style={{ transform: placeOnRing((index / count) * Math.PI * 2) }}
            >
              <Image
                src={product.images[0]}
                alt=""
                fill
                sizes="130px"
                loading="eager"
                draggable={false}
                className="object-cover"
              />
            </span>
          ))}
        </div>
      </div>
      <NameBlocks key={customer.id} name={customer.babyName} />
    </div>
  );
}
