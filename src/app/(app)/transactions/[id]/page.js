import { Suspense } from "react";
import { TransactionDetailView } from "@/components/transactions/TransactionDetailView";
import { Card } from "@/components/ui/Card";

export const metadata = {
  title: "Transaction Details",
};

async function TransactionDetailLoader({ params }) {
  const { id } = await params;
  return <TransactionDetailView key={id} id={id} />;
}

export default function TransactionDetailPage({ params }) {
  return (
    <Suspense fallback={<Card className="p-6 h-56 animate-pulse" />}>
      <TransactionDetailLoader params={params} />
    </Suspense>
  );
}
