"use client";

import { useSyncExternalStore } from "react";

// `?fast=1` i adressen betyr at skjemaet åpnes fra «Ny fast overføring» /
// «Ny fast betaling» på Faste oppdrag, og bryteren for fast oppdrag skal stå på.
// Leses med useSyncExternalStore (false på serveren) i stedet for
// useSearchParams, som ville krevd en Suspense-grense rundt siden.
const subscribeNoop = () => () => {};
const readFast = () => new URLSearchParams(window.location.search).get("fast") === "1";

export default function useFastParam(): boolean {
  return useSyncExternalStore(subscribeNoop, readFast, () => false);
}
