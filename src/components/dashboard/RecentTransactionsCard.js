"use client";

import Link from "next/link";
import { Receipt, ArrowRight, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { SyncStatusBadge } from "@/components/ui/SyncStatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import {
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
} from "@/lib/utils/format";

export function RecentTransactionsCard({ transactions }) {
  const { openQuickAdd } = useQuickAdd();

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>
            Latest local and cloud-synced entries with payment method and status
          </CardDescription>
        </div>
        <Link
          href="/transactions"
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#2563EB] hover:underline shrink-0"
        >
          View all
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent>
        {transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses recorded yet"
            description='Tap "Add Expense" to record your first entry—works both online and offline.'
            action={
              <Button size="sm" onClick={() => openQuickAdd("manual")}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Your First Expense
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {transactions.map((tx) => {
              const isCredit =
                tx.transaction_type === "refund" || tx.transaction_type === "income";
              return (
                <Link
                  key={tx.id}
                  href={`/transactions/${tx.id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tx.category_color || "#64748B" }}
                        aria-hidden="true"
                      />
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {tx.description}
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                      <span>{tx.category_name || "Family & Others"}</span>
                      <span>•</span>
                      <span>
                        {formatDisplayDate(tx.expense_date)}
                        {tx.expense_time ? `, ${formatDisplayTime(tx.expense_time)}` : ""}
                      </span>
                      <span>•</span>
                      <span className="capitalize">
                        {(tx.payment_method || "unknown").replace("_", " ")}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        isCredit ? "text-[#16A34A]" : "text-[#0F172A]"
                      }`}
                    >
                      {isCredit ? "+" : ""}
                      {formatINR(tx.amount)}
                    </p>
                    <div className="flex items-center justify-end gap-1">
                      <Badge tone="neutral">{tx.input_method || "manual"}</Badge>
                      <SyncStatusBadge
                        status={tx.sync_status}
                        error={tx.sync_error}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
