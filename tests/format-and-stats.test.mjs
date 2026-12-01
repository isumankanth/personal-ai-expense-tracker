import test from "node:test";
import assert from "node:assert/strict";
import {
  formatINR,
  formatIndianNumber,
  getKolkataDateString,
  getDateRangeForPreset,
} from "../src/lib/utils/format.js";
import { calculateDashboardStats } from "../src/lib/utils/dashboard-stats.js";

test("formatINR formats Indian currency grouping properly", () => {
  assert.equal(formatINR(50), "₹50");
  assert.equal(formatINR(125000), "₹1,25,000");
  assert.equal(formatINR(0), "₹0");
  assert.equal(formatINR(null), "₹0");
});

test("formatIndianNumber formats numbers with Indian grouping", () => {
  assert.equal(formatIndianNumber(100000), "1,00,000");
});

test("getKolkataDateString resolves Asia/Kolkata date across UTC midnight boundary", () => {
  // 2026-11-30T19:00:00Z is 2026-12-01 00:30:00 IST
  const utcDate = new Date("2026-11-30T19:00:00Z");
  assert.equal(getKolkataDateString(utcDate), "2026-12-01");
});

test("getDateRangeForPreset computes expected date presets", () => {
  const ref = new Date("2026-11-30T10:00:00+05:30");
  assert.deepEqual(getDateRangeForPreset("today", { referenceDate: ref }), {
    from: "2026-11-30",
    to: "2026-11-30",
    label: "Today",
  });
  assert.deepEqual(getDateRangeForPreset("month", { referenceDate: ref }), {
    from: "2026-11-01",
    to: "2026-11-30",
    label: "This month",
  });
  assert.deepEqual(getDateRangeForPreset("previous_month", { referenceDate: ref }), {
    from: "2026-10-01",
    to: "2026-10-31",
    label: "Previous month",
  });
});

test("calculateDashboardStats returns zeroes when transactions are empty", () => {
  const stats = calculateDashboardStats([], {
    referenceDate: new Date("2026-11-30T10:00:00+05:30"),
  });
  assert.equal(stats.todayTotal, 0);
  assert.equal(stats.weekTotal, 0);
  assert.equal(stats.monthTotal, 0);
  assert.equal(stats.transactionCount, 0);
  assert.equal(stats.monthlyBudget, null);
  assert.equal(stats.remainingBudget, null);
  assert.equal(stats.highestCategory, null);
  assert.deepEqual(stats.recentTransactions, []);
});

test("calculateDashboardStats aggregates real expenses and excludes deleted/refunds", () => {
  const ref = new Date("2026-11-30T10:00:00+05:30");
  const sample = [
    {
      id: "1",
      amount: 50,
      description: "Tea",
      category_name: "Food & Drinks",
      expense_date: "2026-11-30",
      expense_time: "09:00:00",
      transaction_type: "expense",
    },
    {
      id: "2",
      amount: 500,
      description: "Petrol",
      category_name: "Transportation",
      expense_date: "2026-11-28",
      expense_time: "18:00:00",
      transaction_type: "expense",
    },
    {
      id: "3",
      amount: 200,
      description: "Cashback",
      category_name: "Family & Others",
      expense_date: "2026-11-30",
      expense_time: "10:00:00",
      transaction_type: "refund",
    },
    {
      id: "4",
      amount: 999,
      description: "Deleted entry",
      category_name: "Shopping",
      expense_date: "2026-11-30",
      expense_time: "11:00:00",
      transaction_type: "expense",
      deleted_at: "2026-11-30T11:05:00Z",
    },
  ];

  const stats = calculateDashboardStats(sample, {
    referenceDate: ref,
    preset: "month",
    monthlyBudget: 5000,
  });

  assert.equal(stats.todayTotal, 50);
  assert.equal(stats.weekTotal, 50); // Nov 30 2026 is Monday; Nov 28 is previous week
  assert.equal(stats.monthTotal, 550);
  assert.equal(stats.transactionCount, 2);
  assert.equal(stats.remainingBudget, 4450);
  assert.equal(stats.highestCategory.name, "Transportation");
  assert.equal(stats.highestCategory.total, 500);
});
