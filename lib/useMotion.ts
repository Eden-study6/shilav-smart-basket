'use client';

import { useSyncExternalStore } from 'react';

/**
 * One switch for all decorative motion, remembered in this browser. It is always
 * off when the system asks for reduced motion.
 */
const KEY = 'basket-motion';
const listeners = new Set<() => void>();
let choice: boolean | null = null;
let isLoaded = false;

function read(): boolean {
  if (!isLoaded) {
    isLoaded = true;
    try {
      const saved = window.localStorage.getItem(KEY);
      choice = saved === null ? null : saved === 'on';
    } catch {
      choice = null; // storage can be blocked; the system setting still applies
    }
  }
  // The system setting is a need, not a preference, so it always wins.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return choice ?? true;
}

function subscribe(listener: () => void): () => void {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  listeners.add(listener);
  query.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    query.removeEventListener('change', listener);
  };
}

export function setMotion(isOn: boolean): void {
  choice = isOn;
  try {
    window.localStorage.setItem(KEY, isOn ? 'on' : 'off');
  } catch {
    // Not remembered, but still applied for this visit.
  }
  listeners.forEach((listener) => listener());
}

export const useMotion = (): boolean => useSyncExternalStore(subscribe, read, () => true);
