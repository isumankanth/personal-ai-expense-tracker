"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2, AlertCircle, Receipt } from "lucide-react";
import { useExpenses } from "@/hooks/use-expenses";
import { getLocalExpenseById } from "@/lib/db/indexeddb";
import { fetchExpenseById } from "@/services/expense-service";
import { TransactionEditModal } from "./TransactionEditModal";
import { SyncStatusBadge } from "@/components/ui/SyncStatusBadge";
import {
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
} from "@/lib/utils/format";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export function TransactionDetailView({ id }) {
  const router = useRouter();
  const { expenses, categories, updateExpense, deleteExpense } = useExpenses();

  const localMatch = expenses.find((item) => item.id === id) || null;
  const [fetchedTx, setFetchedTx] = useState(null);
  const [loading, setLoading] = useState(!localMatch);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const transaction = localMatch || fetchedTx;

  useEffect(() => {
    if (localMatch) return;
    let active = true;

    (async () => {
      try {
        const localDbRow = await getLocalExpenseById(id);
        if (localDbRow && !localDbRow.deleted_at) {
          if (active) {
            setFetchedTx(localDbRow);
            setError("");
            setLoading(false);
          }
          return;
        }

        const res = await fetchExpenseById(id);
        if (active) {
          setFetchedTx(res.expense);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load transaction.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, localMatch]);

  const handleSave = async (txId, updates) => {
    const updated = await updateExpense(txId, updates);
    setFetchedTx(updated);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteExpense(id);
      router.push("/transactions");
    } catch (err) {
      setError(err.message || "Failed to delete transaction.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading && !transaction) {
    return <Card className="p-6 h-56 animate-pulse" />;
  }

  if (error || !transaction) {
    return (
      <Card className="p-5">
        <EmptyState
          icon={error ? AlertCircle : Receipt}
          title={error || "Transaction not found"}
          description="This record may have been deleted or belongs to another account."
          action={
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
            >
              Back to Transactions
            </Link>
          }
        />
      </Card>
    );
  }

  const rows = [
    { label: "Amount", value: formatINR(transaction.amount) },
    { label: "Category", value: transaction.category_name || "Family & Others" },
    { label: "Date", value: formatDisplayDate(transaction.expense_date) },
    { label: "Time", value: formatDisplayTime(transaction.expense_time) },
    {
      label: "Payment Method",
      value: (transaction.payment_method || "unknown").replace("_", " "),
    },
    { label: "Transaction Type", value: transaction.transaction_type || "expense" },
    { label: "Input Source", value: transaction.input_method || "manual" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/transactions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Transactions
        </Link>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: transaction.category_color || "#64748B" }}
                aria-hidden="true"
              />
              <CardTitle>{transaction.description}</CardTitle>
            </div>
            <CardDescription>Transaction ID: {transaction.id}</CardDescription>
          </div>
          <SyncStatusBadge
            status={transaction.sync_status}
            error={transaction.sync_error}
          />
        </CardHeader>

        <CardContent className="divide-y divide-[#E2E8F0]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="py-3 flex items-center justify-between gap-4 text-sm"
            >
              <span className="text-[#64748B]">{row.label}</span>
              <span className="font-medium text-[#0F172A] capitalize tabular-nums">
                {row.value}
              </span>
            </div>
          ))}

          {transaction.notes && (
            <div className="py-3 space-y-1 text-sm">
              <span className="text-[#64748B] block">Notes</span>
              <p className="text-[#0F172A]">{transaction.notes}</p>
            </div>
          )}

          {transaction.original_input && (
            <div className="py-3 space-y-1 text-sm">
              <span className="text-[#64748B] block">Original Input</span>
              <p className="text-[#0F172A] italic">
                &ldquo;{transaction.original_input}&rdquo;
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {isEditing && (
        <TransactionEditModal
          transaction={transaction}
          categories={categories}
          onSave={handleSave}
          onClose={() => setIsEditing(false)}
        />
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <Card className="w-full max-w-sm p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Delete this transaction?
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B]">
              This will remove{" "}
              <strong className="text-[#0F172A]">{transaction.description}</strong> (
              {formatINR(transaction.amount)}) from your records.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
