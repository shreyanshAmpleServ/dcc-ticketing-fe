import { useSyncExternalStore } from 'react';

type Listener = () => void;

let activeCount = 0;
const listeners = new Set<Listener>();

function emitChange(): void {
  listeners.forEach(listener => listener());
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): number {
  return activeCount;
}

/**
 * Increments the active mobile loader counter and notifies subscribers.
 */
export function startMobileLoader(): void {
  activeCount += 1;
  emitChange();
}

/**
 * Decrements the active mobile loader counter and notifies subscribers.
 */
export function stopMobileLoader(): void {
  if (activeCount > 0) {
    activeCount -= 1;
    emitChange();
  }
}

/**
 * Returns true while at least one mobile async operation is in progress.
 */
export function useMobileLoading(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0) > 0;
}
