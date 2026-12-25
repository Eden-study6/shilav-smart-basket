'use client';

import type { PointerEvent, ReactNode } from 'react';

const MAX_DEGREES = 4.5;

/** Leans its card toward the mouse in 3D. Touch and pen leave it flat. */
export function Tilt({ children }: { children: ReactNode }) {
  const lean = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const { style } = event.currentTarget;
    style.setProperty('--ry', `${((x - 0.5) * 2 * MAX_DEGREES).toFixed(2)}deg`);
    style.setProperty('--rx', `${((0.5 - y) * 2 * MAX_DEGREES).toFixed(2)}deg`);
    style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };
  return (
    <div className="tilt h-full" onPointerMove={lean}>
      {children}
    </div>
  );
}
