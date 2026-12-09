"use client";

import { useSyncExternalStore } from "react";

// «Er siden hydrert?» uten setState i en effect (lintregelen
// react-hooks/set-state-in-effect). false på serveren og gjennom hydreringen,
// true etterpå; React håndterer overgangen selv. Kilden endrer seg aldri, så
// subscribe er en no-op. Samme mønster som `mounted` på Betalingsoversikt.
const subscribeNever = () => () => {};
const getHydrated = () => true;
const getHydratedOnServer = () => false;

export default function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNever, getHydrated, getHydratedOnServer);
}

/** sessionStorage.getItem som tåler serveren (der finnes ikke sessionStorage).
 *  Brukes i lazy useState-initialiserere: de kjøres på nytt i nettleseren ved
 *  hydrering, og sidene som bruker dette viser ingenting før `useHydrated()`
 *  er true, så server og klient kan ikke vise ulikt innhold. */
export function readSession(key: string): string | null {
  return typeof window === "undefined" ? null : sessionStorage.getItem(key);
}
