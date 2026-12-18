import { inject, makeStateKey, TransferState } from '@angular/core';

/**
 * Computes a value once during server rendering (or prerendering) and reuses it in the browser,
 * so hydration does not replace server-rendered values with browser-computed ones.
 */
export function serverValue<T>(key: string, factory: () => T): T {
  const state = inject(TransferState);
  const stateKey = makeStateKey<T>(key);
  if (state.hasKey(stateKey)) {
    return state.get(stateKey, undefined as T);
  }
  const value = factory();
  state.set(stateKey, value);
  return value;
}
