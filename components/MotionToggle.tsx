'use client';

import { Pause, Play } from 'lucide-react';
import { setMotion, useMotion } from '@/lib/useMotion';

export function MotionToggle() {
  const isOn = useMotion();
  const label = isOn ? 'עצירת ההנפשות' : 'הפעלת ההנפשות';
  return (
    <button
      type="button"
      onClick={() => setMotion(!isOn)}
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-full bg-white text-brand transition-colors hover:bg-quiet-tint motion-reduce:hidden"
    >
      {isOn ? (
        <Pause className="size-4" aria-hidden />
      ) : (
        <Play className="size-4" aria-hidden />
      )}
    </button>
  );
}
