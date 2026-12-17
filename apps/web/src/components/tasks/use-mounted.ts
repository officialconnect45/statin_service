"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False during server render and hydration, true after. Use for anything that depends on the browser's clock or time zone. */
export function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

// Shared clock, refreshed every minute while something is subscribed.
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribeClock(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((notify) => notify());
    }, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function readClock() {
  if (!now) now = Date.now();
  return now;
}

/** Current time in ms after hydration (updates each minute); null on the server. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeClock, readClock, () => null);
}
