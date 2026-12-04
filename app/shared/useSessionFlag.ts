"use client";

import { useCallback, useSyncExternalStore } from "react";

// Av/på-verdi som lagres i sessionStorage, så valget (f.eks. dark mode fra
// Tools-menyen) følger med mellom sidene. Samme nøkler som internationalPayment
// og transactionDetails bruker. useSyncExternalStore gir `false` på serveren og
// lagret verdi på klienten, uten hydreringsfeil.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export default function useSessionFlag(key: string): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(key) === "true",
    () => false,
  );
  const setValue = useCallback(
    (next: boolean) => {
      sessionStorage.setItem(key, String(next));
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, setValue];
}
