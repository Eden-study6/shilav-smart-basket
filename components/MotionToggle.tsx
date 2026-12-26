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
      className="group grid size-11 place-items-center text-brand motion-reduce:hidden"
    >
      <span className="grid size-7 place-items-center rounded-full bg-white/70 transition-colors group-hover:bg-white">
        {isOn ? (
          <Pause className="size-3.5" aria-hidden />
        ) : (
          <Play className="size-3.5" aria-hidden />
        )}
      </span>
    </button>
  );
}
