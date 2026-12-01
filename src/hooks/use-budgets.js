"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { getKolkataDateString } from "@/lib/utils/format";

const DEFAULT_THRESHOLDS = [50, 75, 90, 100];

function getStorageKey(scopeId) {
  return `expense_ai_budgets_${scopeId || "guest"}`;
}

function getAlertPrefsKey(scopeId) {
  return `expense_ai_budget_alerts_${scopeId || "guest"}`;
}

export function useBudgets(monthStr) {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const scopeId = user?.id || "guest";

  const activeMonth = useMemo(() => {
    if (monthStr && /^\d{4}-\d{2}/.test(monthStr)) {
      return `${monthStr.slice(0, 7)}-01`;
    }
    return `${getKolkataDateString(new Date()).slice(0, 7)}-01`;
  }, [monthStr]);

  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

  // Load cached budgets & alert prefs safely on client
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(getStorageKey(scopeId));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setBudgets(parsed.filter((b) => b.budget_month === activeMonth));
          }
        }
        const prefRaw = localStorage.getItem(getAlertPrefsKey(scopeId));
        if (prefRaw) {
          const pref = JSON.parse(prefRaw);
          if (Array.isArray(pref.thresholds)) setThresholds(pref.thresholds);
          if (typeof pref.browserAlertsEnabled === "boolean") {
            setBrowserAlertsEnabled(pref.browserAlertsEnabled);
          }
        }
      } catch {
        // Ignore malformed local cache
      }
    });

    if (user?.id && isOnline) {
      Promise.resolve().then(async () => {
        if (!active) return;
        setLoading(true);
        try {
          const res = await fetch(
            `/api/budgets?month=${encodeURIComponent(activeMonth.slice(0, 7))}`,
            { cache: "no-store" }
          );
          if (res.ok) {
            const data = await res.json();
            if (active && Array.isArray(data.budgets)) {
              setBudgets(data.budgets);
              localStorage.setItem(
                getStorageKey(scopeId),
                JSON.stringify(data.budgets)
              );
            }
          }
        } finally {
          if (active) setLoading(false);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [scopeId, user, isOnline, activeMonth]);

  const saveBudget = useCallback(
    async ({ category_id = null, amount }) => {
      const numeric = Math.round(Number(amount) * 100) / 100;
      if (!Number.isFinite(numeric) || numeric < 0) {
        throw new Error("Budget amount must be 0 or greater.");
      }

      if (user?.id && isOnline) {
        const res = await fetch("/api/budgets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category_id,
            amount: numeric,
            budget_month: activeMonth,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || "Failed to save budget.");
        }
        setBudgets((prev) => {
          const next = [
            ...prev.filter(
              (b) =>
                !(
                  b.budget_month === activeMonth &&
                  (b.category_id || null) === (category_id || null)
                )
            ),
            payload.budget,
          ];
          if (typeof window !== "undefined") {
            localStorage.setItem(getStorageKey(scopeId), JSON.stringify(next));
          }
          return next;
        });
        return payload.budget;
      }

      // Local cache fallback when offline or unauthenticated
      const localRecord = {
        id: `${activeMonth}-${category_id || "total"}`,
        user_id: scopeId,
        category_id: category_id || null,
        amount: numeric,
        budget_month: activeMonth,
      };
      setBudgets((prev) => {
        const next = [
          ...prev.filter(
            (b) =>
              !(
                b.budget_month === activeMonth &&
                (b.category_id || null) === (category_id || null)
              )
          ),
          localRecord,
        ];
        if (typeof window !== "undefined") {
          localStorage.setItem(getStorageKey(scopeId), JSON.stringify(next));
        }
        return next;
      });
      return localRecord;
    },
    [user, isOnline, activeMonth, scopeId]
  );

  const removeBudget = useCallback(
    async (budgetId) => {
      if (user?.id && isOnline && /^[0-9a-f-]{36}$/i.test(budgetId)) {
        const res = await fetch(`/api/budgets?id=${encodeURIComponent(budgetId)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error(payload.error || "Failed to delete budget.");
        }
      }
      setBudgets((prev) => {
        const next = prev.filter((b) => b.id !== budgetId);
        if (typeof window !== "undefined") {
          localStorage.setItem(getStorageKey(scopeId), JSON.stringify(next));
        }
        return next;
      });
    },
    [user, isOnline, scopeId]
  );

  const updateAlertSettings = useCallback(
    (nextThresholds, nextBrowserEnabled) => {
      setThresholds(nextThresholds);
      setBrowserAlertsEnabled(nextBrowserEnabled);
      if (typeof window !== "undefined") {
        localStorage.setItem(
          getAlertPrefsKey(scopeId),
          JSON.stringify({
            thresholds: nextThresholds,
            browserAlertsEnabled: nextBrowserEnabled,
          })
        );
      }
    },
    [scopeId]
  );

  const monthlyBudgetRow = useMemo(
    () => budgets.find((b) => !b.category_id && b.budget_month === activeMonth) || null,
    [budgets, activeMonth]
  );

  const categoryBudgets = useMemo(
    () => budgets.filter((b) => Boolean(b.category_id) && b.budget_month === activeMonth),
    [budgets, activeMonth]
  );

  return {
    activeMonth,
    budgets,
    monthlyBudget: monthlyBudgetRow ? Number(monthlyBudgetRow.amount) : null,
    monthlyBudgetRow,
    categoryBudgets,
    thresholds,
    browserAlertsEnabled,
    loading,
    saveBudget,
    removeBudget,
    updateAlertSettings,
  };
}
