"use client";

import { useState, useMemo } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Trash2,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PAYMENT_METHODS } from "@/lib/constants/payment-methods";
import {
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
} from "@/lib/utils/format";

export function ExpenseConfirmationCard({
  items: initialItems,
  categories,
  inputSource,
  originalInput,
  onConfirmSave,
  onBack,
  onCancel,
}) {
  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const [entries, setEntries] = useState(() =>
    initialItems.map((item, idx) => ({
      ...item,
      _localKey: `${idx}-${item.description || "item"}`,
      _editing: Boolean(item.needs_clarification),
    }))
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const updateEntry = (localKey, patch) => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry._localKey === localKey ? { ...entry, ...patch } : entry
      )
    );
  };

  const removeEntry = (localKey) => {
    setEntries((prev) => prev.filter((entry) => entry._localKey !== localKey));
  };

  const handleConfirm = async () => {
    setError("");

    if (entries.length === 0) {
      setError("No transactions selected to save.");
      return;
    }

    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const num = Number(entry.amount);
      if (!Number.isFinite(num) || num <= 0) {
        setError(
          `Entry #${i + 1} is missing a valid amount. Please enter the amount in ₹.`
        );
        updateEntry(entry._localKey, { _editing: true });
        return;
      }
      if (!entry.description || !String(entry.description).trim()) {
        setError(
          `Entry #${i + 1} is missing a description. Please clarify what you spent on.`
        );
        updateEntry(entry._localKey, { _editing: true });
        return;
      }
    }

    setSaving(true);
    try {
      await onConfirmSave(
        entries.map((entry) => ({
          amount: Number(entry.amount),
          description: String(entry.description).trim(),
          category_id: entry.category_id || null,
          expense_date: entry.expense_date,
          expense_time: (entry.expense_time || "00:00:00").slice(0, 8),
          payment_method: entry.payment_method || "unknown",
          transaction_type: entry.transaction_type || "expense",
          input_method: inputSource,
          original_input: originalInput || entry.original_input || null,
        }))
      );
    } catch (err) {
      setError(err?.message || "Failed to save transaction(s).");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Edit input
        </button>
        <Badge tone="primary">
          {entries.length > 1
            ? `${entries.length} transactions detected`
            : "Confirm Recognized Expense"}
        </Badge>
      </div>

      {originalInput && (
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-[#475569]">
          <span className="font-semibold text-[#0F172A]">Heard / Typed:</span>{" "}
          &ldquo;{originalInput}&rdquo;
        </div>
      )}

      {error && (
        <div
          className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        {entries.map((entry, idx) => {
          const missingAmt =
            !entry.amount || !Number.isFinite(Number(entry.amount)) || Number(entry.amount) <= 0;
          const missingDesc = !entry.description || !String(entry.description).trim();
          const lowConf = Number(entry.confidence) < 0.7;

          return (
            <div
              key={entry._localKey}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">
                    {entries.length > 1 ? `Expense #${idx + 1}` : "Recognized Expense"}
                  </span>
                  {entry.transaction_type !== "expense" && (
                    <Badge tone="success">{entry.transaction_type}</Badge>
                  )}
                  <Badge tone={lowConf || missingAmt || missingDesc ? "warning" : "success"}>
                    {Math.round((entry.confidence || 0) * 100)}% confidence
                  </Badge>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateEntry(entry._localKey, { _editing: !entry._editing })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    {entry._editing ? "Preview" : "Edit Details"}
                  </button>
                  {entries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeEntry(entry._localKey)}
                      className="w-7 h-7 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                      aria-label={`Remove entry ${idx + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {(missingAmt || missingDesc || lowConf) && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {missingAmt
                      ? "Amount could not be detected. Please enter the amount before saving."
                      : missingDesc
                        ? "Description is missing. Please clarify what you spent on."
                        : "Confidence is low—please review and confirm these details."}
                  </span>
                </div>
              )}

              {!entry._editing ? (
                <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs sm:text-sm">
                  <div>
                    <dt className="text-[#64748B] text-xs">Amount</dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums">
                      {formatINR(entry.amount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs">Description</dt>
                    <dd className="font-semibold text-[#0F172A]">
                      {entry.description}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs">Category</dt>
                    <dd className="text-[#0F172A]">{entry.category}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs">Payment Method</dt>
                    <dd className="text-[#0F172A] capitalize">
                      {(entry.payment_method || "unknown").replace("_", " ")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs">Date &amp; Time</dt>
                    <dd className="text-[#0F172A]">
                      {formatDisplayDate(entry.expense_date)},{" "}
                      {formatDisplayTime(entry.expense_time)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs">Input</dt>
                    <dd className="text-[#0F172A] capitalize">{inputSource}</dd>
                  </div>
                </dl>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        placeholder="Enter amount"
                        value={entry.amount ?? ""}
                        onChange={(e) =>
                          updateEntry(entry._localKey, { amount: e.target.value })
                        }
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] px-2.5 text-sm tabular-nums bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Type
                      </label>
                      <select
                        value={entry.transaction_type || "expense"}
                        onChange={(e) =>
                          updateEntry(entry._localKey, {
                            transaction_type: e.target.value,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
                      >
                        <option value="expense">Expense</option>
                        <option value="refund">Refund</option>
                        <option value="income">Income</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#0F172A] mb-1">
                      Description *
                    </label>
                    <input
                      type="text"
                      placeholder="What was this expense for?"
                      value={entry.description ?? ""}
                      onChange={(e) =>
                        updateEntry(entry._localKey, { description: e.target.value })
                      }
                      className="w-full h-9 rounded-lg border border-[#E2E8F0] px-2.5 text-sm bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Category
                      </label>
                      <select
                        value={entry.category_id || ""}
                        onChange={(e) => {
                          const cat = categories.find((c) => c.id === e.target.value);
                          updateEntry(entry._localKey, {
                            category_id: e.target.value,
                            category: cat?.name || entry.category,
                          });
                        }}
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
                      >
                        {rootCategories.map((parent) => {
                          const children = categories.filter(
                            (c) => c.parent_id === parent.id
                          );
                          if (children.length === 0) {
                            return (
                              <option key={parent.id} value={parent.id}>
                                {parent.name}
                              </option>
                            );
                          }
                          return (
                            <optgroup key={parent.id} label={parent.name}>
                              <option value={parent.id}>{parent.name}</option>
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

                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Payment Method
                      </label>
                      <select
                        value={entry.payment_method || "unknown"}
                        onChange={(e) =>
                          updateEntry(entry._localKey, {
                            payment_method: e.target.value,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
                      >
                        {PAYMENT_METHODS.map((pm) => (
                          <option key={pm.value} value={pm.value}>
                            {pm.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={entry.expense_date}
                        onChange={(e) =>
                          updateEntry(entry._localKey, {
                            expense_date: e.target.value,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] px-2 text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0F172A] mb-1">
                        Time
                      </label>
                      <input
                        type="time"
                        value={(entry.expense_time || "00:00").slice(0, 5)}
                        onChange={(e) =>
                          updateEntry(entry._localKey, {
                            expense_time: e.target.value,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-[#E2E8F0] px-2 text-sm bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={saving || entries.length === 0}>
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Saving...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {entries.length > 1
                ? `Confirm and Save All (${entries.length})`
                : "Confirm and Save"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
