"use client";

import { useState, useMemo } from "react";
import { X, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PAYMENT_METHODS } from "@/lib/constants/payment-methods";

export function TransactionEditModal({
  transaction,
  categories,
  onSave,
  onClose,
}) {
  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const [form, setForm] = useState({
    amount: String(transaction.amount ?? ""),
    description: transaction.description || "",
    category_id: transaction.category_id || "",
    expense_date: transaction.expense_date || "",
    expense_time: (transaction.expense_time || "00:00").slice(0, 5),
    payment_method: transaction.payment_method || "unknown",
    transaction_type: transaction.transaction_type || "expense",
    notes: transaction.notes || "",
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const numericAmount = Number(form.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Amount must be greater than ₹0.");
      return;
    }
    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }

    setSaving(true);
    try {
      await onSave(transaction.id, {
        amount: numericAmount,
        description: form.description.trim(),
        category_id: form.category_id || null,
        expense_date: form.expense_date,
        expense_time: form.expense_time,
        payment_method: form.payment_method,
        transaction_type: form.transaction_type,
        notes: form.notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to update transaction.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-tx-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <h2 id="edit-tx-title" className="text-base font-semibold text-[#0F172A]">
            Edit Transaction
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            aria-label="Close edit modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
          {error && (
            <div
              className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-amount"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Amount (₹) *
              </label>
              <input
                id="edit-amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="edit-type"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Type
              </label>
              <select
                id="edit-type"
                value={form.transaction_type}
                onChange={(e) =>
                  setForm((p) => ({ ...p, transaction_type: e.target.value }))
                }
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
              >
                <option value="expense">Expense</option>
                <option value="refund">Refund</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-description"
              className="block text-xs font-medium text-[#0F172A] mb-1"
            >
              Description *
            </label>
            <input
              id="edit-description"
              type="text"
              required
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="edit-category"
              className="block text-xs font-medium text-[#0F172A] mb-1"
            >
              Category
            </label>
            <select
              id="edit-category"
              value={form.category_id}
              onChange={(e) =>
                setForm((p) => ({ ...p, category_id: e.target.value }))
              }
              className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              <option value="">Uncategorized</option>
              {rootCategories.map((parent) => {
                const children = categories.filter((c) => c.parent_id === parent.id);
                if (children.length === 0) {
                  return (
                    <option key={parent.id} value={parent.id}>
                      {parent.name}
                    </option>
                  );
                }
                return (
                  <optgroup key={parent.id} label={parent.name}>
                    <option value={parent.id}>{parent.name} (General)</option>
                    {children.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {parent.name} → {sub.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="edit-date"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Date
              </label>
              <input
                id="edit-date"
                type="date"
                required
                value={form.expense_date}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expense_date: e.target.value }))
                }
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 text-sm bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="edit-time"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Time
              </label>
              <input
                id="edit-time"
                type="time"
                required
                value={form.expense_time}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expense_time: e.target.value }))
                }
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 text-sm bg-white"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label
                htmlFor="edit-payment"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Payment Method
              </label>
              <select
                id="edit-payment"
                value={form.payment_method}
                onChange={(e) =>
                  setForm((p) => ({ ...p, payment_method: e.target.value }))
                }
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-notes"
              className="block text-xs font-medium text-[#0F172A] mb-1"
            >
              Notes
            </label>
            <input
              id="edit-notes"
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
