import Dexie from "dexie";

export const SYNC_STATES = {
  SYNCED: "synced",
  PENDING: "pending",
  SYNCING: "syncing",
  FAILED: "failed",
};

export const LOCAL_GUEST_USER_ID = "local-guest";

let dbInstance = null;

/**
 * Lazily opens the Dexie IndexedDB instance in browser environments only.
 */
export function getLocalDb() {
  if (typeof window === "undefined") {
    return null;
  }

  if (!dbInstance) {
    dbInstance = new Dexie("PersonalAIExpenseTrackerDB");
    dbInstance.version(1).stores({
      expenses:
        "id, user_id, expense_date, sync_status, updated_at, deleted_at, [user_id+deleted_at], [user_id+sync_status]",
      categories: "id, user_id, parent_id, sync_status",
      sync_queue:
        "++queue_id, entity_id, user_id, entity_type, operation, status, next_retry_at, [user_id+entity_id]",
      meta: "key",
    });
  }

  return dbInstance;
}

/**
 * Generates a stable RFC4122 v4 UUID for local-first records.
 */
export function generateStableUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getMetaValue(key) {
  const db = getLocalDb();
  if (!db) return null;
  const row = await db.meta.get(key);
  return row ? row.value : null;
}

export async function setMetaValue(key, value) {
  const db = getLocalDb();
  if (!db) return;
  await db.meta.put({ key, value });
}

export async function getOrCreateDeviceId() {
  const existing = await getMetaValue("device_id");
  if (existing) return existing;
  const created = generateStableUuid();
  await setMetaValue("device_id", created);
  return created;
}

export async function getCachedUserId() {
  return getMetaValue("last_user_id");
}

export async function setCachedUserId(userId) {
  if (!userId) return;
  await setMetaValue("last_user_id", userId);
}

export async function getLastSyncedAt(userId) {
  if (!userId) return null;
  return getMetaValue(`last_synced_at_${userId}`);
}

export async function setLastSyncedAt(userId, isoTimestamp) {
  if (!userId || !isoTimestamp) return;
  await setMetaValue(`last_synced_at_${userId}`, isoTimestamp);
}

export async function getLocalExpenses(userId) {
  const db = getLocalDb();
  if (!db || !userId) return [];
  const rows = await db.expenses.where("user_id").equals(userId).toArray();
  return rows;
}

export async function getLocalExpenseById(id) {
  const db = getLocalDb();
  if (!db || !id) return null;
  return (await db.expenses.get(id)) || null;
}

export async function putLocalExpense(expense) {
  const db = getLocalDb();
  if (!db || !expense?.id) return;
  await db.expenses.put(expense);
}

export async function bulkPutLocalExpenses(expenses = []) {
  const db = getLocalDb();
  if (!db || expenses.length === 0) return;
  await db.expenses.bulkPut(expenses);
}

export async function getLocalCategories(userId) {
  const db = getLocalDb();
  if (!db || !userId) return [];
  return db.categories.where("user_id").equals(userId).toArray();
}

export async function replaceSyncedLocalCategories(userId, serverCategories = []) {
  const db = getLocalDb();
  if (!db || !userId) return;
  await db.transaction("rw", db.categories, async () => {
    const existing = await db.categories.where("user_id").equals(userId).toArray();
    const unsyncedIds = new Set(
      existing
        .filter((c) => c.sync_status && c.sync_status !== SYNC_STATES.SYNCED)
        .map((c) => c.id)
    );
    // Remove previously synced categories that were deleted on server
    const toDelete = existing
      .filter((c) => !unsyncedIds.has(c.id))
      .map((c) => c.id);
    if (toDelete.length > 0) {
      await db.categories.bulkDelete(toDelete);
    }
    const rows = serverCategories
      .filter((c) => !unsyncedIds.has(c.id))
      .map((c) => ({ ...c, sync_status: SYNC_STATES.SYNCED }));
    if (rows.length > 0) {
      await db.categories.bulkPut(rows);
    }
  });
}

async function upsertQueueRow(db, { user_id, entity_type, entity_id, operation, payload }) {
  const nowIso = new Date().toISOString();
  const existing = await db.sync_queue
    .where("[user_id+entity_id]")
    .equals([user_id, entity_id])
    .first();

  if (existing) {
    await db.sync_queue.update(existing.queue_id, {
      operation,
      payload,
      status: SYNC_STATES.PENDING,
      next_retry_at: nowIso,
      updated_at: nowIso,
    });
  } else {
    await db.sync_queue.add({
      user_id,
      entity_type,
      entity_id,
      operation,
      payload,
      status: SYNC_STATES.PENDING,
      attempts: 0,
      last_error: null,
      next_retry_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    });
  }
}

/**
 * Adds or coalesces a pending sync queue entry for a local entity mutation.
 * Preserves existing retry metadata cleanly while updating the latest payload.
 */
export async function enqueueSyncOperation(entry) {
  const db = getLocalDb();
  if (!db || !entry?.user_id || !entry?.entity_id) return;

  await db.transaction("rw", db.sync_queue, async () => {
    await upsertQueueRow(db, entry);
  });
}

export async function getSyncQueueForUser(userId) {
  const db = getLocalDb();
  if (!db || !userId) return [];
  return db.sync_queue.where("user_id").equals(userId).toArray();
}

export async function updateSyncQueueItem(queueId, changes) {
  const db = getLocalDb();
  if (!db || !queueId) return;
  await db.sync_queue.update(queueId, {
    ...changes,
    updated_at: new Date().toISOString(),
  });
}

export async function removeSyncQueueItem(queueId) {
  const db = getLocalDb();
  if (!db || !queueId) return;
  await db.sync_queue.delete(queueId);
}

/**
 * Promotes guest local-only records (recorded offline before signing in) to the
 * authenticated user's ID and queues them for sync so zero offline data is lost.
 */
export async function promoteGuestRecordsToUser(userId) {
  const db = getLocalDb();
  if (!db || !userId) return 0;

  const guestExpenses = await db.expenses
    .where("user_id")
    .equals(LOCAL_GUEST_USER_ID)
    .toArray();

  if (guestExpenses.length === 0) return 0;

  await db.transaction("rw", db.expenses, db.sync_queue, async () => {
    for (const item of guestExpenses) {
      const promoted = {
        ...item,
        user_id: userId,
        sync_status: SYNC_STATES.PENDING,
      };
      await db.expenses.put(promoted);
      await upsertQueueRow(db, {
        user_id: userId,
        entity_type: "expense",
        entity_id: promoted.id,
        operation: promoted.deleted_at ? "delete" : "upsert",
        payload: promoted,
      });
    }
  });

  return guestExpenses.length;
}
