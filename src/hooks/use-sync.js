"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOnlineStatus } from "./use-online-status";
import {
  SYNC_STATES,
  getLastSyncedAt,
  getSyncQueueForUser,
} from "@/lib/db/indexeddb";
import {
  synchronizeUserRecords,
  tryRegisterBackgroundSync,
} from "@/services/sync-service";

/**
 * Manages automatic & manual synchronization with fallback triggers
 * (mount, online reconnect, tab visibility, and periodic retry).
 */
export function useSync(userId, onSyncSuccess) {
  const isOnline = useOnlineStatus();
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAtState] = useState(null);
  const [lastSyncError, setLastSyncError] = useState("");
  const onSyncSuccessRef = useRef(onSyncSuccess);

  useEffect(() => {
    onSyncSuccessRef.current = onSyncSuccess;
  }, [onSyncSuccess]);

  const refreshQueueCounts = useCallback(async () => {
    if (!userId) {
      setPendingCount(0);
      setFailedCount(0);
      return;
    }

    const [queue, lastAt] = await Promise.all([
      getSyncQueueForUser(userId),
      getLastSyncedAt(userId),
    ]);

    setPendingCount(
      queue.filter(
        (item) =>
          item.status === SYNC_STATES.PENDING ||
          item.status === SYNC_STATES.SYNCING
      ).length
    );
    setFailedCount(
      queue.filter((item) => item.status === SYNC_STATES.FAILED).length
    );
    if (lastAt) {
      setLastSyncedAtState(lastAt);
    }
  }, [userId]);

  const triggerSync = useCallback(
    async ({ force = false } = {}) => {
      if (!userId) {
        return { skipped: true };
      }
      if (!isOnline) {
        await tryRegisterBackgroundSync();
        await refreshQueueCounts();
        return { skipped: true, reason: "offline" };
      }

      setSyncing(true);
      setLastSyncError("");
      try {
        const result = await synchronizeUserRecords(userId, { force });
        await refreshQueueCounts();
        if (!result.skipped && onSyncSuccessRef.current) {
          await onSyncSuccessRef.current(result);
        }
        return result;
      } catch (err) {
        setLastSyncError(err?.message || "Synchronization failed.");
        await refreshQueueCounts();
        return { skipped: false, error: err?.message };
      } finally {
        setSyncing(false);
      }
    },
    [userId, isOnline, refreshQueueCounts]
  );

  // Refresh counts and sync when userId or online connectivity becomes available
  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      await refreshQueueCounts();
      if (active && isOnline) {
        await triggerSync({ force: false });
      }
    });
    return () => {
      active = false;
    };
  }, [userId, isOnline, refreshQueueCounts, triggerSync]);

  // Fallback sync when returning to the app tab while online
  useEffect(() => {
    if (!userId || typeof document === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        triggerSync({ force: false });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId, triggerSync]);

  // Periodic backoff retry check when pending or failed items remain
  useEffect(() => {
    if (!userId || !isOnline || (pendingCount === 0 && failedCount === 0)) {
      return;
    }
    const timer = setInterval(() => {
      triggerSync({ force: false });
    }, 30000);
    return () => clearInterval(timer);
  }, [userId, isOnline, pendingCount, failedCount, triggerSync]);

  return {
    isOnline,
    syncing,
    pendingCount,
    failedCount,
    lastSyncedAt,
    lastSyncError,
    refreshQueueCounts,
    triggerSync,
  };
}
