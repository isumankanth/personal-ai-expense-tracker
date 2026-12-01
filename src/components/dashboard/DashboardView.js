"use client";

import Link from "next/link";
import { useState, useMemo, useSyncExternalStore } from "react";
import { LogIn, AlertCircle, AlertTriangle } from "lucide-react";
import { DateFilterBar } from "./DateFilterBar";
import { OverviewCards } from "./OverviewCards";
import { QuickActions } from "./QuickActions";
import { SpendingAnalyticsSection } from "./SpendingAnalyticsSection";
import { RecentTransactionsCard } from "./RecentTransactionsCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { useExpenses } from "@/hooks/use-expenses";
import { useBudgets } from "@/hooks/use-budgets";
import { calculateDashboardStats } from "@/lib/utils/dashboard-stats";
import { formatINR, getKolkataDateString } from "@/lib/utils/format";

function subscribeNoop() {
  return () => {};
}

function getClientTodayStr() {
  return getKolkataDateString(new Date());
}

const FALLBACK_DATE = "2026-01-01";

export function DashboardView() {
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const { user: rawUser, loading: authLoading } = useAuth();
  const user = hydrated ? rawUser : null;
  const { expenses, loading: dataLoading, error, sync } = useExpenses();

  const todayStr = useSyncExternalStore(
    subscribeNoop,
    getClientTodayStr,
    () => FALLBACK_DATE
  );

  const { monthlyBudget, thresholds } = useBudgets(todayStr.slice(0, 7));

  const [preset, setPreset] = useState("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const effectiveFrom = customFrom || todayStr;
  const effectiveTo = customTo || todayStr;

  const stats = useMemo(
    () =>
      calculateDashboardStats(expenses, {
        preset,
        customFrom: effectiveFrom,
        customTo: effectiveTo,
        referenceDateStr: todayStr,
        monthlyBudget,
      }),
    [expenses, preset, effectiveFrom, effectiveTo, todayStr, monthlyBudget]
  );

  const triggeredThreshold = useMemo(() => {
    if (!monthlyBudget || monthlyBudget <= 0) return null;
    const pct = (stats.monthTotal / monthlyBudget) * 100;
    const crossed = [...thresholds]
      .sort((a, b) => b - a)
      .find((t) => pct >= t);
    return crossed ? { threshold: crossed, pct: Math.round(pct) } : null;
  }, [monthlyBudget, stats.monthTotal, thresholds]);

  return (
    <div className="space-y-5">
      {!authLoading && !user && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#0F172A]">
              Local-first mode active — sign in to sync across devices
            </p>
            <p className="text-xs text-[#475569]">
              Expenses recorded now are safely stored in IndexedDB and will sync automatically when you sign in.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center h-9 px-4 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Create account
            </Link>
          </div>
        </div>
      )}

      {triggeredThreshold && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs sm:text-sm ${
            triggeredThreshold.pct >= 100
              ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
              : "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]"
          }`}
          role="status"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Monthly budget alert: you have used{" "}
              <strong>{triggeredThreshold.pct}%</strong> ({formatINR(stats.monthTotal)} of{" "}
              {formatINR(monthlyBudget)}).
            </span>
          </div>
          <Link href="/budgets" className="font-semibold underline shrink-0">
            Manage
          </Link>
        </div>
      )}

      {(error || sync.lastSyncError) && (
        <div
          className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#DC2626]"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error || `Sync failed: ${sync.lastSyncError}`}</span>
          </div>
          {user && sync.lastSyncError && (
            <button
              type="button"
              onClick={() => sync.triggerSync({ force: true })}
              className="text-xs font-semibold underline shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      <DateFilterBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={effectiveFrom}
        customTo={effectiveTo}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        rangeLabel={stats.activeRange.label}
      />

      {dataLoading && expenses.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <OverviewCards stats={stats} />
      )}

      <QuickActions />

      <SpendingAnalyticsSection
        stats={stats}
        expenses={expenses}
        todayStr={todayStr}
      />

      <RecentTransactionsCard transactions={stats.recentTransactions} />
    </div>
  );
}
