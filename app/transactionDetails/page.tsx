import { fetchPayments } from "@/lib/payments";
import type { Metadata } from "next";
import PaymentDetailsView from "./PaymentDetailsView";

export const metadata: Metadata = { title: "Transaksjonsdetaljer" };

export const dynamic = "force-dynamic";

export default async function TransactionDetailsPage() {
  const payments = await fetchPayments();

  return <PaymentDetailsView payments={payments} />;
}
