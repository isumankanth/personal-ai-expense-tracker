"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useSync } from "@/hooks/use-sync";
import { DEFAULT_CATEGORIES } from "@/lib/constants/categories";
import {
  LOCAL_GUEST_USER_ID,
  SYNC_STATES,
  enqueueSyncOperation,
  generateStableUuid,
  getCachedUserId,
  getLocalCategories,
  getLocalExpenses,
  putLocalExpense,
  setCachedUserId,
} from "@/lib/db/indexeddb";
import {
  createCategoryRecord,
  updateCategoryRecord,
  deleteCategoryRecord,
} from "@/services/expense-service";

const ExpenseDataContext = createContext(null);

function flattenDefaultCategories(userId) {
  const rows = [];
  for (const cat of DEFAULT_CATEGORIES) {
    rows.push({
      id: cat.id,
      user_id: userId,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      parent_id: null,
      is_default: true,
      sync_status: SYNC_STATES.SYNCED,
    });
    for (const sub of cat.subcategories || []) {
      rows.push({
        id: `${cat.id}-${sub.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        user_id: userId,
        name: sub,
        icon: cat.icon,
        color: cat.color,
        parent_id: cat.id,
        is_default: true,
        sync_status: SYNC_STATES.SYNCED,
      });
    }
  }
  return rows;
}

function enrichSingleExpense(expense, categories = []) {
  const cat = expense.category_id
    ? categories.find((c) => c.id === expense.category_id)
    : null;
  const parent =
    cat && cat.parent_id
      ? categories.find((c) => c.id === cat.parent_id)
      : null;

  return {
    ...expense,
    amount: Number(expense.amount),
    category_name: cat
      ? parent
        ? `${parent.name} / ${cat.name}`
        : cat.name
      : expense.category_name || "Family & Others",
    category_short_name: cat
      ? cat.name
      : expense.category_short_name || "Family & Others",
    category_color: cat
      ? cat.color
      : expense.category_color || "#64748B",
    category_icon: cat ? cat.icon : expense.category_icon || "users",
    parent_category_id: cat
      ? cat.parent_id || cat.id
      : expense.parent_category_id || null,
  };
}

export function ExpenseDataProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();

  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeScopeId, setActiveScopeId] = useState(LOCAL_GUEST_USER_ID);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const toastTimerRef = useRef(null);

  const showFeedback = useCallback((tone, message) => {
    setFeedback({ tone, message });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setFeedback(null);
    }, 4500);
  }, []);

  const dismissFeedback = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setFeedback(null);
  }, []);

  const loadLocalSnapshot = useCallback(async (scopeId) => {
    const [localExp, localCats] = await Promise.all([
      getLocalExpenses(scopeId),
      getLocalCategories(scopeId),
    ]);
    const effectiveCats =
      localCats.length > 0 ? localCats : flattenDefaultCategories(scopeId);
    const activeExp = localExp
      .filter((tx) => !tx.deleted_at)
      .map((tx) => enrichSingleExpense(tx, effectiveCats))
      .sort((a, b) => {
        const d = String(b.expense_date || "").localeCompare(
          String(a.expense_date || "")
        );
        if (d !== 0) return d;
        return String(b.expense_time || "").localeCompare(
          String(a.expense_time || "")
        );
      });

    setCategories(effectiveCats);
    setExpenses(activeExp);
  }, []);

  // Determine active local storage scope (authenticated user, cached offline user, or guest)
  useEffect(() => {
    if (authLoading) return;
    let active = true;

    (async () => {
      try {
        let scopeId = LOCAL_GUEST_USER_ID;
        if (user?.id) {
          scopeId = user.id;
          await setCachedUserId(user.id);
        } else if (!isOnline) {
          const cached = await getCachedUserId();
          if (cached) scopeId = cached;
        }

        if (!active) return;
        setActiveScopeId(scopeId);
        await loadLocalSnapshot(scopeId);
        if (active) setError("");
      } catch (err) {
        if (active) setError(err?.message || "Failed to load local database.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, user, isOnline, loadLocalSnapshot]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleSyncSuccess = useCallback(
    async (syncResult) => {
      if (user?.id && syncResult && !syncResult.skipped) {
        await loadLocalSnapshot(user.id);
      }
    },
    [user, loadLocalSnapshot]
  );

  const sync = useSync(user?.id || null, handleSyncSuccess);

  const refresh = useCallback(async () => {
    await loadLocalSnapshot(activeScopeId);
    if (user?.id && isOnline) {
      await sync.triggerSync({ force: true });
    }
  }, [activeScopeId, loadLocalSnapshot, user, isOnline, sync]);

  const createExpense = useCallback(
    async (payload) => {
      const nowIso = new Date().toISOString();
      const id = payload.id || generateStableUuid();
      const scopeId = user?.id || activeScopeId || LOCAL_GUEST_USER_ID;

      const rawExpense = {
        ...payload,
        id,
        user_id: scopeId,
        currency: "INR",
        expense_time:
          payload.expense_time?.length === 5
            ? `${payload.expense_time}:00`
            : payload.expense_time,
        payment_method: payload.payment_method || "unknown",
        transaction_type: payload.transaction_type || "expense",
        input_method: payload.input_method || "manual",
        created_at: payload.created_at || nowIso,
        updated_at: nowIso,
        deleted_at: null,
        sync_status: SYNC_STATES.PENDING,
        sync_error: null,
      };

      const enriched = enrichSingleExpense(rawExpense, categories);

      // 1. Save locally to IndexedDB first (local-first persistence)
      await putLocalExpense(enriched);
      await enqueueSyncOperation({
        user_id: scopeId,
        entity_type: "expense",
        entity_id: enriched.id,
        operation: "upsert",
        payload: enriched,
      });

      setExpenses((prev) => [enriched, ...prev]);
      await sync.refreshQueueCounts();

      // 2. Sync to Supabase when online and signed in
      if (user?.id && isOnline) {
        const res = await sync.triggerSync({ force: true });
        if (res?.error) {
          showFeedback(
            "info",
            `Saved "${enriched.description}" locally. Cloud sync will retry automatically.`
          );
        } else {
          showFeedback(
            "success",
            `Saved "${enriched.description}" (₹${enriched.amount}) & synced.`
          );
        }
      } else {
        showFeedback(
          "info",
          `Saved "${enriched.description}" locally (${
            !isOnline ? "offline queue" : "sign in to sync"
          }).`
        );
      }

      return enriched;
    },
    [user, activeScopeId, categories, isOnline, sync, showFeedback]
  );

  const updateExpense = useCallback(
    async (id, updates) => {
      const existing = expenses.find((item) => item.id === id);
      if (!existing) {
        throw new Error("Transaction not found in local store.");
      }

      const nowIso = new Date().toISOString();
      const merged = enrichSingleExpense(
        {
          ...existing,
          ...updates,
          expense_time:
            updates.expense_time?.length === 5
              ? `${updates.expense_time}:00`
              : updates.expense_time || existing.expense_time,
          updated_at: nowIso,
          sync_status: SYNC_STATES.PENDING,
          sync_error: null,
        },
        categories
      );

      await putLocalExpense(merged);
      await enqueueSyncOperation({
        user_id: activeScopeId,
        entity_type: "expense",
        entity_id: id,
        operation: "upsert",
        payload: merged,
      });

      setExpenses((prev) =>
        prev.map((item) => (item.id === id ? merged : item))
      );
      await sync.refreshQueueCounts();

      if (user?.id && isOnline) {
        const res = await sync.triggerSync({ force: true });
        if (res?.error) {
          showFeedback("info", `Updated "${merged.description}" locally (sync pending).`);
        } else {
          showFeedback("success", `Updated "${merged.description}".`);
        }
      } else {
        showFeedback("info", `Updated "${merged.description}" locally (pending sync).`);
      }

      return merged;
    },
    [expenses, categories, activeScopeId, user, isOnline, sync, showFeedback]
  );

  const deleteExpense = useCallback(
    async (id) => {
      const existing = expenses.find((item) => item.id === id);
      if (!existing) return;

      const nowIso = new Date().toISOString();
      const softDeleted = {
        ...existing,
        deleted_at: nowIso,
        updated_at: nowIso,
        sync_status: SYNC_STATES.PENDING,
      };

      await putLocalExpense(softDeleted);
      await enqueueSyncOperation({
        user_id: activeScopeId,
        entity_type: "expense",
        entity_id: id,
        operation: "delete",
        payload: softDeleted,
      });

      setExpenses((prev) => prev.filter((item) => item.id !== id));
      await sync.refreshQueueCounts();

      if (user?.id && isOnline) {
        const res = await sync.triggerSync({ force: true });
        if (res?.error) {
          showFeedback("info", "Deleted locally. Cloud removal queued for retry.");
        } else {
          showFeedback("success", "Transaction deleted.");
        }
      } else {
        showFeedback("info", "Deleted locally (pending sync).");
      }
    },
    [expenses, activeScopeId, user, isOnline, sync, showFeedback]
  );

  const createCategory = useCallback(
    async (payload) => {
      const { category } = await createCategoryRecord(payload);
      setCategories((prev) => [...prev, category]);
      if (user?.id) {
        await sync.triggerSync({ force: true });
      }
      showFeedback("success", `Category "${category.name}" created.`);
      return category;
    },
    [user, sync, showFeedback]
  );

  const updateCategory = useCallback(
    async (id, payload) => {
      const { category } = await updateCategoryRecord(id, payload);
      setCategories((prev) =>
        prev.map((item) => (item.id === id ? category : item))
      );
      if (user?.id) {
        await sync.triggerSync({ force: true });
      }
      showFeedback("success", `Category "${category.name}" updated.`);
      return category;
    },
    [user, sync, showFeedback]
  );

  const deleteCategory = useCallback(
    async (id, reassignToCategoryId = null) => {
      await deleteCategoryRecord(id, reassignToCategoryId);
      setCategories((prev) =>
        prev.filter((item) => item.id !== id && item.parent_id !== id)
      );
      if (user?.id) {
        await sync.triggerSync({ force: true });
      }
      showFeedback("success", "Category deleted.");
    },
    [user, sync, showFeedback]
  );

  return (
    <ExpenseDataContext.Provider
      value={{
        expenses,
        categories,
        loading: authLoading || loading,
        error,
        feedback,
        dismissFeedback,
        showFeedback,
        refresh,
        createExpense,
        updateExpense,
        deleteExpense,
        createCategory,
        updateCategory,
        deleteCategory,
        sync,
      }}
    >
      {children}
    </ExpenseDataContext.Provider>
  );
}

export function useExpenses() {
  const ctx = useContext(ExpenseDataContext);
  if (!ctx) {
    throw new Error("useExpenses must be used within an ExpenseDataProvider");
  }
  return ctx;
}
