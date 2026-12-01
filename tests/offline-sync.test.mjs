import test from "node:test";
import assert from "node:assert/strict";
import {
  mergeServerAndLocalExpenses,
  calculateRetryBackoffMs,
} from "../src/lib/db/merge.js";

test("mergeServerAndLocalExpenses preserves pending and failed local edits without duplication", () => {
  const local = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      amount: 75,
      description: "Edited locally offline",
      sync_status: "pending",
      created_at: "2026-11-30T10:00:00.000Z",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      amount: 120,
      description: "Failed sync preserved",
      sync_status: "failed",
      created_at: "2026-11-30T11:00:00.000Z",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      amount: 50,
      description: "Old synced tea",
      sync_status: "synced",
      created_at: "2026-11-30T08:00:00.000Z",
    },
  ];

  const server = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      amount: 50,
      description: "Stale server version",
      created_at: "2026-11-30T10:00:00.000Z",
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      amount: 55,
      description: "Updated on another device",
      created_at: "2026-11-30T08:00:00.000Z",
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      amount: 300,
      description: "Dinner from server",
      created_at: "2026-11-30T14:00:00.000Z",
    },
  ];

  const merged = mergeServerAndLocalExpenses(local, server);
  assert.equal(merged.length, 4);

  const byId = Object.fromEntries(merged.map((m) => [m.id, m]));
  // Pending local record must NOT be overwritten by server
  assert.equal(byId["11111111-1111-4111-8111-111111111111"].amount, 75);
  assert.equal(byId["11111111-1111-4111-8111-111111111111"].sync_status, "pending");
  // Failed local record must NEVER be deleted
  assert.equal(byId["22222222-2222-4222-8222-222222222222"].sync_status, "failed");
  // Synced record receives server update without duplicate
  assert.equal(byId["33333333-3333-4333-8333-333333333333"].amount, 55);
  assert.equal(byId["33333333-3333-4333-8333-333333333333"].sync_status, "synced");
  // New server record added
  assert.equal(byId["44444444-4444-4444-8444-444444444444"].amount, 300);
});

test("mergeServerAndLocalExpenses filters soft-deleted synced records", () => {
  const merged = mergeServerAndLocalExpenses(
    [
      {
        id: "55555555-5555-4555-8555-555555555555",
        amount: 90,
        description: "Deleted offline",
        deleted_at: "2026-11-30T15:00:00.000Z",
        sync_status: "pending",
      },
    ],
    []
  );
  assert.equal(merged.length, 0);
});

test("calculateRetryBackoffMs scales exponentially and caps at 5 minutes", () => {
  assert.equal(calculateRetryBackoffMs(1), 5000);
  assert.equal(calculateRetryBackoffMs(2), 15000);
  assert.equal(calculateRetryBackoffMs(3), 45000);
  assert.equal(calculateRetryBackoffMs(10), 300000);
});
