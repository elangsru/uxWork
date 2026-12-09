import type { Metadata } from "next";

// Sidetittelen (<title>). Siden selv er en klientkomponent og kan ikke
// eksportere metadata, så den settes her.
export const metadata: Metadata = { title: "Beløpsgrense ved betaling" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
