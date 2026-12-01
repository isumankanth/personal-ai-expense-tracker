"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Wallet,
  Bell,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
} from "lucide-react";
import { useExpenses } from "@/hooks/use-expenses";
import { useBudgets } from "@/hooks/use-budgets";
import { formatINR, getKolkataDateString } from "@/lib/utils/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

function subscribeNoop() {
  return () => {};
}

function getClientMonth() {
  return getKolkataDateString(new Date()).slice(0, 7);
}

const AVAILABLE_THRESHOLDS = [50, 75, 90, 100];

export function BudgetsView() {
  const currentMonth = useSyncExternalStore(
    subscribeNoop,
    getClientMonth,
    () => "2026-01"
  );

  const [selectedMonth, setSelectedMonth] = useState(() => currentMonth);
  const { expenses, categories, showFeedback } = useExpenses();
  const {
    monthlyBudget,
    categoryBudgets,
    thresholds,
    browserAlertsEnabled,
    saveBudget,
    removeBudget,
    updateAlertSettings,
  } = useBudgets(selectedMonth);

  const [monthlyInput, setMonthlyInput] = useState("");
  const [catIdInput, setCatIdInput] = useState("");
  const [catAmountInput, setCatAmountInput] = useState("");
  const [savingMonthly, setSavingMonthly] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const effectiveCatId = catIdInput || (rootCategories[0]?.id ?? "");

  const monthExpenses = useMemo(
    () =>
      expenses.filter(
        (tx) =>
          !tx.deleted_at &&
          (tx.transaction_type || "expense") === "expense" &&
          (tx.expense_date || "").startsWith(selectedMonth)
      ),
    [expenses, selectedMonth]
  );

  const totalSpentThisMonth = useMemo(
    () => monthExpenses.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0),
    [monthExpenses]
  );

  const spentByCategory = useMemo(() => {
    const map = new Map();
    for (const tx of monthExpenses) {
      const key = tx.parent_category_id || tx.category_id;
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + (Number(tx.amount) || 0));
    }
    return map;
  }, [monthExpenses]);

  const handleSaveMonthly = async (e) => {
    e.preventDefault();
    const val = Number(monthlyInput);
    if (!Number.isFinite(val) || val < 0) {
      showFeedback("danger", "Enter a valid monthly budget amount.");
      return;
    }
    setSavingMonthly(true);
    try {
      await saveBudget({ category_id: null, amount: val });
      setMonthlyInput("");
      showFeedback("success", `Monthly budget for ${selectedMonth} saved.`);
    } catch (err) {
      showFeedback("danger", err.message || "Failed to save monthly budget.");
    } finally {
      setSavingMonthly(false);
    }
  };

  const handleSaveCategoryBudget = async (e) => {
    e.preventDefault();
    const val = Number(catAmountInput);
    if (!effectiveCatId || !Number.isFinite(val) || val < 0) {
      showFeedback("danger", "Select a category and enter a valid amount.");
      return;
    }
    setSavingCategory(true);
    try {
      await saveBudget({ category_id: effectiveCatId, amount: val });
      setCatAmountInput("");
      showFeedback("success", "Category budget saved.");
    } catch (err) {
      showFeedback("danger", err.message || "Failed to save category budget.");
    } finally {
      setSavingCategory(false);
    }
  };

  const toggleThreshold = (pct) => {
    const next = thresholds.includes(pct)
      ? thresholds.filter((t) => t !== pct)
      : [...thresholds, pct].sort((a, b) => a - b);
    updateAlertSettings(next, browserAlertsEnabled);
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showFeedback("info", "Browser notifications are not supported on this device.");
      return;
    }
    if (browserAlertsEnabled) {
      updateAlertSettings(thresholds, false);
      showFeedback("info", "Budget browser notifications disabled.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      updateAlertSettings(thresholds, true);
      showFeedback("success", "Budget notifications enabled.");
    } else {
      updateAlertSettings(thresholds, false);
      showFeedback("info", "Notification permission was not granted.");
    }
  };

  const monthlyUtilization =
    monthlyBudget && monthlyBudget > 0
      ? Math.round((totalSpentThisMonth / monthlyBudget) * 100)
      : 0;
  const remainingMonthly =
    monthlyBudget !== null ? monthlyBudget - totalSpentThisMonth : null;

  return (
    <div className="space-y-5">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">Budget Month</h2>
          <p className="text-xs text-[#64748B]">
            Monitor monthly and category limits with threshold alerts
          </p>
        </div>
        <input
          type="month"
          aria-label="Budget month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm bg-white"
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Total Monthly Budget</CardTitle>
              <CardDescription>Overall spending target for {selectedMonth}</CardDescription>
            </div>
            {monthlyBudget !== null && (
              <Badge
                tone={
                  monthlyUtilization >= 100
                    ? "danger"
                    : monthlyUtilization >= 75
                      ? "warning"
                      : "success"
                }
              >
                {monthlyUtilization}% used
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {monthlyBudget !== null ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <span className="text-[11px] text-[#64748B] block">Budget</span>
                    <span className="text-sm font-bold tabular-nums text-[#0F172A]">
                      {formatINR(monthlyBudget)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <span className="text-[11px] text-[#64748B] block">Spent</span>
                    <span className="text-sm font-bold tabular-nums text-[#0F172A]">
                      {formatINR(totalSpentThisMonth)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <span className="text-[11px] text-[#64748B] block">Remaining</span>
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        remainingMonthly < 0 ? "text-[#DC2626]" : "text-[#16A34A]"
                      }`}
                    >
                      {formatINR(remainingMonthly)}
                    </span>
                  </div>
                </div>

                <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      monthlyUtilization >= 100
                        ? "bg-[#DC2626]"
                        : monthlyUtilization >= 75
                          ? "bg-[#D97706]"
                          : "bg-[#2563EB]"
                    }`}
                    style={{ width: `${Math.min(100, monthlyUtilization)}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                No overall monthly budget configured for {selectedMonth} yet.
              </p>
            )}

            <form onSubmit={handleSaveMonthly} className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="100"
                placeholder={
                  monthlyBudget !== null
                    ? `Update (${formatINR(monthlyBudget)})`
                    : "Enter monthly budget (₹)"
                }
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                className="flex-1 h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums bg-white"
              />
              <Button type="submit" disabled={savingMonthly}>
                {savingMonthly ? "Saving..." : "Save Budget"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Alert Thresholds</CardTitle>
              <CardDescription>
                Customize warnings at 50%, 75%, 90%, and 100% budget usage
              </CardDescription>
            </div>
            <Bell className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_THRESHOLDS.map((pct) => {
                const active = thresholds.includes(pct);
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => toggleThreshold(pct)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]"
                        : "bg-white border-[#E2E8F0] text-[#64748B]"
                    }`}
                    aria-pressed={active}
                  >
                    {pct}% {pct === 100 ? "(Exceeded)" : "Usage"}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Device Notifications
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Notifications are only sent when you explicitly grant permission.
                </p>
              </div>
              <Button
                variant={browserAlertsEnabled ? "soft" : "secondary"}
                size="sm"
                onClick={handleRequestNotificationPermission}
              >
                {browserAlertsEnabled ? "Enabled" : "Allow Alerts"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Category Budgets</CardTitle>
            <CardDescription>
              Assign spending limits to specific categories for {selectedMonth}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleSaveCategoryBudget}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <div className="sm:col-span-5">
              <select
                aria-label="Category for budget"
                value={effectiveCatId}
                onChange={(e) => setCatIdInput(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
              >
                {rootCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <input
                type="number"
                min="0"
                step="50"
                placeholder="Category limit (₹)"
                value={catAmountInput}
                onChange={(e) => setCatAmountInput(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" className="w-full" disabled={savingCategory}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Set Limit
              </Button>
            </div>
          </form>

          {categoryBudgets.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No category budgets set"
              description="Add a spending cap above for categories like Food & Drinks or Shopping."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categoryBudgets.map((budget) => {
                const cat = categories.find((c) => c.id === budget.category_id);
                const spent = spentByCategory.get(budget.category_id) || 0;
                const limit = Number(budget.amount) || 0;
                const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                const remaining = limit - spent;

                return (
                  <div
                    key={budget.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: cat?.color || "#2563EB" }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {cat?.name || "Category"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          tone={
                            pct >= 100 ? "danger" : pct >= 75 ? "warning" : "success"
                          }
                        >
                          {pct >= 100 ? (
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          )}
                          {pct}%
                        </Badge>
                        <button
                          type="button"
                          onClick={() => removeBudget(budget.id)}
                          className="text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                          aria-label={`Remove ${cat?.name || ""} budget`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-white border border-[#E2E8F0] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 100
                            ? "bg-[#DC2626]"
                            : pct >= 75
                              ? "bg-[#D97706]"
                              : "bg-[#2563EB]"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
                      <span>
                        Spent: <strong className="text-[#0F172A]">{formatINR(spent)}</strong> /{" "}
                        {formatINR(limit)}
                      </span>
                      <span
                        className={
                          remaining < 0
                            ? "text-[#DC2626] font-semibold"
                            : "text-[#16A34A] font-medium"
                        }
                      >
                        {remaining < 0
                          ? `Over by ${formatINR(Math.abs(remaining))}`
                          : `${formatINR(remaining)} left`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
