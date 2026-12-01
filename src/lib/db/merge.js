/**
 * Merges server expense records with local IndexedDB records safely.
 * - Never deletes or overwrites local records that have unsynced changes
 *   (sync_status === 'pending' | 'syncing' | 'failed').
 * - Deduplicates strictly by stable UUID `id`.
 * - Preserves original creation timestamps.
 */
export function mergeServerAndLocalExpenses(localRows = [], serverRows = []) {
  const byId = new Map();

  for (const local of localRows) {
    if (!local || !local.id) continue;
    byId.set(local.id, local);
  }

  for (const server of serverRows) {
    if (!server || !server.id) continue;
    const existing = byId.get(server.id);

    if (
      existing &&
      (existing.sync_status === "pending" ||
        existing.sync_status === "syncing" ||
        existing.sync_status === "failed")
    ) {
      // Keep unsynced local mutation until sync succeeds
      continue;
    }

    byId.set(server.id, {
      ...server,
      sync_status: "synced",
      sync_error: null,
    });
  }

  return Array.from(byId.values()).filter((row) => !row.deleted_at);
}

/**
 * Computes exponential backoff delay (in ms) for failed sync retries.
 * Caps at 5 minutes.
 */
export function calculateRetryBackoffMs(attempts = 1) {
  const safeAttempts = Math.max(1, Number(attempts) || 1);
  return Math.min(300000, 5000 * Math.pow(3, safeAttempts - 1));
}
