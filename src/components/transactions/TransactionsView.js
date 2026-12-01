"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import {
  Search,
  SlidersHorizontal,
  Receipt,
  Plus,
  Pencil,
  Trash2,
  Eye,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useExpenses } from "@/hooks/use-expenses";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { TransactionEditModal } from "./TransactionEditModal";
import { SyncStatusBadge } from "@/components/ui/SyncStatusBadge";
import { PAYMENT_METHODS } from "@/lib/constants/payment-methods";
import {
  filterAndSortTransactions,
  groupTransactionsByDate,
} from "@/lib/utils/transactions";
import {
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
} from "@/lib/utils/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

const INITIAL_FILTERS = {
  search: "",
  sort: "newest",
  categoryId: "",
  dateFrom: "",
  dateTo: "",
  paymentMethod: "",
  transactionType: "",
  minAmount: "",
  maxAmount: "",
};

const PAGE_SIZE = 30;

export function TransactionsView() {
  const { user } = useAuth();
  const {
    expenses,
    categories,
    loading,
    updateExpense,
    deleteExpense,
    sync,
  } = useExpenses();
  const { openQuickAdd } = useQuickAdd();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const filteredTransactions = useMemo(
    () => filterAndSortTransactions(expenses, filters),
    [expenses, filters]
  );

  const paginatedTransactions = useMemo(
    () => filteredTransactions.slice(0, visibleCount),
    [filteredTransactions, visibleCount]
  );

  const groupedByDate = useMemo(
    () => groupTransactionsByDate(paginatedTransactions),
    [paginatedTransactions]
  );

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.search ||
          filters.categoryId ||
          filters.dateFrom ||
          filters.dateTo ||
          filters.paymentMethod ||
          filters.transactionType ||
          filters.minAmount ||
          filters.maxAmount ||
          filters.sort !== "newest"
      ),
    [filters]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const firstFailedError = useMemo(() => {
    const failedTx = expenses.find(
      (tx) => tx.sync_status === "failed" && tx.sync_error
    );
    return sync.lastSyncError || failedTx?.sync_error || "";
  }, [expenses, sync.lastSyncError]);

  return (
    <div className="space-y-4">
      {(sync.failedCount > 0 || firstFailedError) && (
        <div
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 text-xs sm:text-sm text-[#DC2626]"
          role="alert"
        >
          <span>
            <strong>Sync error:</strong>{" "}
            {firstFailedError || "Unable to synchronize pending records."}
          </span>
          {user && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => sync.triggerSync({ force: true })}
              disabled={!sync.isOnline || sync.syncing}
            >
              Retry Sync
            </Button>
          )}
        </div>
      )}
      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Transaction History</CardTitle>
            <CardDescription>
              {filteredTransactions.length} matching{" "}
              {filteredTransactions.length === 1 ? "transaction" : "transactions"}
              {sync.pendingCount > 0 && ` • ${sync.pendingCount} pending sync`}
              {sync.failedCount > 0 && ` • ${sync.failedCount} sync failed`}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => sync.triggerSync({ force: true })}
                disabled={!sync.isOnline || sync.syncing}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${sync.syncing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {sync.syncing ? "Syncing..." : "Sync"}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Filters
            </Button>
            <Button size="sm" onClick={() => openQuickAdd("manual")}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Expense
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search transactions by description"
                placeholder="Search by description, notes, or category..."
                value={filters.search}
                onChange={(e) => {
                  setFilters((p) => ({ ...p, search: e.target.value }));
                  setVisibleCount(PAGE_SIZE);
                }}
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-white text-sm text-[#0F172A]"
              />
            </div>

            <select
              aria-label="Sort transactions"
              value={filters.sort}
              onChange={(e) =>
                setFilters((p) => ({ ...p, sort: e.target.value }))
              }
              className="h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white text-sm text-[#0F172A]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  setFilters(INITIAL_FILTERS);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  Category
                </label>
                <select
                  id="filter-category"
                  value={filters.categoryId}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, categoryId: e.target.value }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
                >
                  <option value="">All categories</option>
                  {rootCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-payment"
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  Payment Method
                </label>
                <select
                  id="filter-payment"
                  value={filters.paymentMethod}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, paymentMethod: e.target.value }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
                >
                  <option value="">All methods</option>
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.value} value={pm.value}>
                      {pm.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-type"
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  Transaction Type
                </label>
                <select
                  id="filter-type"
                  value={filters.transactionType}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, transactionType: e.target.value }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
                >
                  <option value="">All types</option>
                  <option value="expense">Expense</option>
                  <option value="refund">Refund</option>
                  <option value="income">Income</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-date-from"
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  From Date
                </label>
                <input
                  id="filter-date-from"
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, dateFrom: e.target.value }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-date-to"
                  className="block text-xs font-medium text-[#64748B] mb-1"
                >
                  To Date
                </label>
                <input
                  id="filter-date-to"
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, dateTo: e.target.value }))
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="filter-min-amt"
                    className="block text-xs font-medium text-[#64748B] mb-1"
                  >
                    Min ₹
                  </label>
                  <input
                    id="filter-min-amt"
                    type="number"
                    min="0"
                    placeholder="0"
                    value={filters.minAmount}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, minAmount: e.target.value }))
                    }
                    className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="filter-max-amt"
                    className="block text-xs font-medium text-[#64748B] mb-1"
                  >
                    Max ₹
                  </label>
                  <input
                    id="filter-max-amt"
                    type="number"
                    min="0"
                    placeholder="Any"
                    value={filters.maxAmount}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, maxAmount: e.target.value }))
                    }
                    className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {loading && expenses.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse"
            />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={Receipt}
            title={
              hasActiveFilters
                ? "No transactions match your filters"
                : "No transactions recorded yet"
            }
            description={
              hasActiveFilters
                ? "Try clearing or widening your search, date, or amount filters."
                : "Record your first expense—works both online and offline."
            }
            action={
              hasActiveFilters ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button size="sm" onClick={() => openQuickAdd("manual")}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add First Expense
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <Card key={group.date}>
              <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] rounded-t-2xl flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    {formatDisplayDate(group.date)}
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    {group.count} {group.count === 1 ? "entry" : "entries"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#64748B] block">Daily spending</span>
                  <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                    {formatINR(group.totalExpense)}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#E2E8F0]">
                {group.items.map((tx) => {
                  const isCredit =
                    tx.transaction_type === "refund" ||
                    tx.transaction_type === "income";

                  return (
                    <div
                      key={tx.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: tx.category_color || "#64748B",
                            }}
                            aria-hidden="true"
                          />
                          <Link
                            href={`/transactions/${tx.id}`}
                            className="text-sm font-semibold text-[#0F172A] hover:text-[#2563EB] truncate"
                          >
                            {tx.description}
                          </Link>
                          {isCredit && (
                            <Badge tone="success">{tx.transaction_type}</Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                          <span>{tx.category_name || "Family & Others"}</span>
                          <span>•</span>
                          <span>{formatDisplayTime(tx.expense_time)}</span>
                          <span>•</span>
                          <span className="capitalize">
                            {(tx.payment_method || "unknown").replace("_", " ")}
                          </span>
                          <span>•</span>
                          <span className="capitalize">{tx.input_method || "manual"}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="flex items-center gap-2">
                          <SyncStatusBadge
                            status={tx.sync_status}
                            error={tx.sync_error}
                          />
                          <span
                            className={`text-sm font-bold tabular-nums ${
                              isCredit ? "text-[#16A34A]" : "text-[#0F172A]"
                            }`}
                          >
                            {isCredit ? "+" : ""}
                            {formatINR(tx.amount)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <Link
                            href={`/transactions/${tx.id}`}
                            className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] flex items-center justify-center"
                            aria-label={`View details for ${tx.description}`}
                            title="View details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setEditingTx(tx)}
                            className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#2563EB] hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer"
                            aria-label={`Edit ${tx.description}`}
                            title="Edit transaction"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tx)}
                            className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                            aria-label={`Delete ${tx.description}`}
                            title="Delete transaction"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          {filteredTransactions.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              >
                Load more ({filteredTransactions.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}

      {editingTx && (
        <TransactionEditModal
          transaction={editingTx}
          categories={categories}
          onSave={updateExpense}
          onClose={() => setEditingTx(null)}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tx-title"
        >
          <Card className="w-full max-w-sm p-5 space-y-4">
            <h2 id="delete-tx-title" className="text-base font-semibold text-[#0F172A]">
              Delete transaction?
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B]">
              Are you sure you want to delete{" "}
              <strong className="text-[#0F172A]">{deleteTarget.description}</strong> (
              {formatINR(deleteTarget.amount)})?
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
