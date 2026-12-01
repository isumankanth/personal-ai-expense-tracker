import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAiParseResult } from "../src/lib/ai/normalize.js";
import { checkRateLimit } from "../src/lib/ai/rate-limit.js";
import {
  buildMonthlyReport,
  buildDashboardChartSeries,
} from "../src/services/report-service.js";
import {
  generateExpensesCsv,
  parseAndValidateImportCsv,
  validateBackupPayload,
} from "../src/lib/utils/export-import.js";

test("normalizeAiParseResult handles missing amount/description, refunds, and never guesses payment method", () => {
  const missingAmount = normalizeAiParseResult(
    {
      is_expense: true,
      items: [
        {
          amount: null,
          description: "Tea",
          category: "Food & Drinks",
          confidence: 0.85,
        },
      ],
    },
    {
      currentDate: "2026-12-01",
      currentTime: "10:15:00",
      originalInput: "I drank tea",
    }
  );
  assert.equal(missingAmount.is_expense, true);
  assert.equal(missingAmount.items[0].amount, null);
  assert.equal(missingAmount.items[0].needs_clarification, true);
  assert.deepEqual(missingAmount.items[0].missing_fields, ["amount"]);
  assert.equal(missingAmount.items[0].payment_method, "unknown");
  assert.equal(missingAmount.items[0].expense_time, "10:15:00");

  const multiAndRefund = normalizeAiParseResult(
    {
      is_expense: true,
      items: [
        {
          amount: 150,
          description: "Lunch",
          category: "Food & Drinks",
          payment_method: "GPay",
          transaction_type: "expense",
          expense_date: "2026-12-01",
          expense_time: "13:00:00",
          confidence: 0.96,
        },
        {
          amount: 40,
          description: "Cashback",
          category: "Family & Others",
          payment_method: "UPI",
          transaction_type: "refund",
          confidence: 0.91,
        },
      ],
    },
    { currentDate: "2026-12-01", currentTime: "14:00:00" }
  );

  assert.equal(multiAndRefund.items.length, 2);
  assert.equal(multiAndRefund.items[0].payment_method, "upi");
  assert.equal(multiAndRefund.items[1].transaction_type, "refund");
  assert.equal(multiAndRefund.items[1].expense_time, "14:00:00");

  const nonExpense = normalizeAiParseResult({
    is_expense: false,
    reason: "Greeting detected",
    items: [],
  });
  assert.equal(nonExpense.is_expense, false);
  assert.equal(nonExpense.items.length, 0);
});

test("checkRateLimit enforces sliding window limits", () => {
  const key = `test-user-${Date.now()}`;
  assert.equal(checkRateLimit(key, { limit: 2, windowMs: 60000 }).allowed, true);
  assert.equal(checkRateLimit(key, { limit: 2, windowMs: 60000 }).allowed, true);
  const blocked = checkRateLimit(key, { limit: 2, windowMs: 60000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test("buildMonthlyReport and buildDashboardChartSeries compute month comparison accurately", () => {
  const expenses = [
    {
      id: "1",
      amount: 500,
      description: "Groceries",
      category_short_name: "Food & Drinks",
      expense_date: "2026-12-01",
      transaction_type: "expense",
    },
    {
      id: "2",
      amount: 300,
      description: "Petrol",
      category_short_name: "Transportation",
      expense_date: "2026-12-01",
      transaction_type: "expense",
    },
    {
      id: "3",
      amount: 400,
      description: "Electricity",
      category_short_name: "Bills & Utilities",
      expense_date: "2026-11-15",
      transaction_type: "expense",
    },
  ];

  const report = buildMonthlyReport(expenses, {
    mode: "current_month",
    referenceDateStr: "2026-12-01",
  });

  assert.equal(report.overview.totalSpending, 800);
  assert.equal(report.overview.transactionCount, 2);
  assert.equal(report.comparison.previousMonth, "2026-11");
  assert.equal(report.comparison.previousSpending, 400);
  assert.equal(report.comparison.difference, 400);
  assert.equal(report.comparison.percentageChange, 100);

  const charts = buildDashboardChartSeries(
    expenses,
    { from: "2026-12-01", to: "2026-12-01" },
    "2026-12-01"
  );
  assert.equal(charts.dailySeries.length, 1);
  assert.equal(charts.dailySeries[0].amount, 800);
  assert.equal(charts.monthlySeries.length, 6);
});

test("CSV export, CSV import preview, and JSON backup validation work safely", () => {
  const csv = generateExpensesCsv([
    {
      id: "11111111-1111-4111-8111-111111111111",
      expense_date: "2026-12-01",
      expense_time: "10:00:00",
      description: "Tea, Snacks",
      amount: 50,
      currency: "INR",
      category_name: "Food & Drinks",
      payment_method: "upi",
      transaction_type: "expense",
      input_method: "voice",
      notes: "=SUM(A1)",
    },
  ]);

  assert.ok(csv.startsWith("Transaction ID,Date,Time,Description,Amount,Currency,Category,Payment method,Transaction type,Input source,Notes"));
  assert.ok(csv.includes('"Tea, Snacks"'));
  assert.ok(csv.includes("'=SUM(A1)"));

  const preview = parseAndValidateImportCsv(csv, [
    { id: "cat-food", name: "Food & Drinks" },
  ]);
  assert.equal(preview.validRows.length, 1);
  assert.equal(preview.invalidRows.length, 0);
  assert.equal(preview.validRows[0].category_id, "cat-food");

  const badBackup = validateBackupPayload({ invalid: true });
  assert.equal(badBackup.valid, false);
});
