"use client";

import { useCallback, useSyncExternalStore } from "react";

// Av/på-verdi som lagres i sessionStorage, så valget (f.eks. dark mode fra
// Tools-menyen) følger med mellom sidene. Samme nøkler som internationalPayment
// og transactionDetails bruker. useSyncExternalStore gir standardverdien på
// serveren og lagret verdi på klienten, uten hydreringsfeil. Uten lagret verdi
// brukes `defaultValue` (false hvis ikke satt).
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export default function useSessionFlag(key: string, defaultValue = false): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const stored = sessionStorage.getItem(key);
      return stored === null ? defaultValue : stored === "true";
    },
    () => defaultValue,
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
