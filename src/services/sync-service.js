import {
  SYNC_STATES,
  bulkPutLocalExpenses,
  getLocalExpenseById,
  getLocalExpenses,
  getOrCreateDeviceId,
  getSyncQueueForUser,
  promoteGuestRecordsToUser,
  putLocalExpense,
  removeSyncQueueItem,
  replaceSyncedLocalCategories,
  setLastSyncedAt,
  updateSyncQueueItem,
} from "@/lib/db/indexeddb";
import {
  calculateRetryBackoffMs,
  mergeServerAndLocalExpenses,
} from "@/lib/db/merge";

const activeSyncByUser = new Map();

/**
 * Synchronizes queued local changes with POST /api/sync and merges server state
 * into IndexedDB without ever deleting unsynced local data on failure.
 */
export function synchronizeUserRecords(userId, options = {}) {
  if (!userId) {
    return Promise.resolve({ skipped: true, reason: "unauthenticated" });
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return Promise.resolve({ skipped: true, reason: "offline" });
  }

  if (activeSyncByUser.has(userId)) {
    return activeSyncByUser.get(userId);
  }

  const runPromise = (async () => {
    const force = Boolean(options.force);
    const nowMs = Date.now();

    // Ensure any offline guest records are attached to this signed-in user before syncing
    await promoteGuestRecordsToUser(userId);

    const deviceId = await getOrCreateDeviceId();
    const queue = await getSyncQueueForUser(userId);

    const dueItems = queue.filter((item) => {
      if (force) return true;
      if (item.status === SYNC_STATES.PENDING) return true;
      if (item.status === SYNC_STATES.FAILED) {
        const nextMs = item.next_retry_at ? Date.parse(item.next_retry_at) : 0;
        return !Number.isFinite(nextMs) || nextMs <= nowMs;
      }
      return false;
    });

    // Mark due items as syncing
    for (const item of dueItems) {
      await updateSyncQueueItem(item.queue_id, {
        status: SYNC_STATES.SYNCING,
      });
      if (item.entity_type === "expense") {
        const localRow = await getLocalExpenseById(item.entity_id);
        if (localRow) {
          await putLocalExpense({
            ...localRow,
            sync_status: SYNC_STATES.SYNCING,
          });
        }
      }
    }

    const operations = dueItems.map((item) => ({
      entity_type: item.entity_type,
      entity_id: item.entity_id,
      operation: item.operation,
      payload: item.payload,
    }));

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: deviceId,
          operations,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Sync failed with HTTP ${response.status}`);
      }

      const resultById = new Map(
        (data.results || []).map((r) => [r.entity_id, r])
      );

      for (const item of dueItems) {
        const res = resultById.get(item.entity_id);
        if (!res || res.status === "synced") {
          await removeSyncQueueItem(item.queue_id);
          const localRow = await getLocalExpenseById(item.entity_id);
          if (localRow && !localRow.deleted_at) {
            await putLocalExpense({
              ...localRow,
              sync_status: SYNC_STATES.SYNCED,
              sync_error: null,
            });
          }
        } else {
          const attempts = (item.attempts || 0) + 1;
          const retryDelay = calculateRetryBackoffMs(attempts);
          const nextRetryAt = new Date(Date.now() + retryDelay).toISOString();
          await updateSyncQueueItem(item.queue_id, {
            status: SYNC_STATES.FAILED,
            attempts,
            last_error: res.error || "Failed to sync item.",
            next_retry_at: nextRetryAt,
          });
          const localRow = await getLocalExpenseById(item.entity_id);
          if (localRow) {
            await putLocalExpense({
              ...localRow,
              sync_status: SYNC_STATES.FAILED,
              sync_error: res.error || "Sync failed",
            });
          }
        }
      }

      const localRows = await getLocalExpenses(userId);
      const mergedExpenses = mergeServerAndLocalExpenses(
        localRows,
        data.expenses || []
      );

      // Update local IndexedDB store safely
      if (mergedExpenses.length > 0) {
        await bulkPutLocalExpenses(mergedExpenses);
      }

      if (Array.isArray(data.categories)) {
        await replaceSyncedLocalCategories(userId, data.categories);
      }

      if (data.syncedAt) {
        await setLastSyncedAt(userId, data.syncedAt);
      }

      return {
        skipped: false,
        syncedAt: data.syncedAt,
        results: data.results || [],
        expenses: mergedExpenses,
        categories: data.categories || [],
      };
    } catch (err) {
      // Preserve local records & mark queued items as failed with exponential backoff
      const errorMessage = err?.message || "Network error during sync.";
      for (const item of dueItems) {
        const attempts = (item.attempts || 0) + 1;
        const retryDelay = calculateRetryBackoffMs(attempts);
        const nextRetryAt = new Date(Date.now() + retryDelay).toISOString();
        await updateSyncQueueItem(item.queue_id, {
          status: SYNC_STATES.FAILED,
          attempts,
          last_error: errorMessage,
          next_retry_at: nextRetryAt,
        });
        const localRow = await getLocalExpenseById(item.entity_id);
        if (localRow) {
          await putLocalExpense({
            ...localRow,
            sync_status:
              typeof navigator !== "undefined" && !navigator.onLine
                ? SYNC_STATES.PENDING
                : SYNC_STATES.FAILED,
            sync_error: errorMessage,
          });
        }
      }
      throw err;
    }
  })().finally(() => {
    activeSyncByUser.delete(userId);
  });

  activeSyncByUser.set(userId, runPromise);
  return runPromise;
}

/**
 * Registers a Background Sync tag when the browser supports ServiceWorkerRegistration.sync.
 * Fails silently when unsupported; foreground/online fallback always handles sync.
 */
export async function tryRegisterBackgroundSync() {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (registration && "sync" in registration) {
      await registration.sync.register("expense-sync");
    }
  } catch {
    // Background Sync API is optional across browsers
  }
}
