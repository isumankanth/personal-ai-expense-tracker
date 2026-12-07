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
import {
  DEFAULT_GEMINI_MODEL,
  normalizeGeminiModel,
  buildFinancialContextSummary,
  askGeminiReportAssistant,
} from "../src/lib/ai/report-assistant.js";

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

test("buildFinancialContextSummary aggregates expenses, monthly rollups, payment methods, and budgets", () => {
  const categories = [
    { id: "cat-food", name: "Food & Drinks", parent_id: null },
    { id: "cat-travel", name: "Transportation", parent_id: null },
  ];
  const expenses = [
    {
      id: "e1",
      amount: 150,
      description: "Lunch",
      category_id: "cat-food",
      parent_category_id: "cat-food",
      category_name: "Food & Drinks",
      expense_date: "2026-12-07",
      expense_time: "13:00:00",
      payment_method: "upi",
      transaction_type: "expense",
      input_method: "voice",
    },
    {
      id: "e2",
      amount: 500,
      description: "Petrol",
      category_id: "cat-travel",
      parent_category_id: "cat-travel",
      category_name: "Transportation",
      expense_date: "2026-11-20",
      expense_time: "18:00:00",
      payment_method: "cash",
      transaction_type: "expense",
      input_method: "manual",
    },
    {
      id: "e3",
      amount: 50,
      description: "Cashback",
      category_id: "cat-food",
      category_name: "Food & Drinks",
      expense_date: "2026-12-05",
      expense_time: "10:00:00",
      payment_method: "upi",
      transaction_type: "refund",
      input_method: "manual",
    },
  ];
  const budgets = [
    { id: "b1", category_id: null, amount: 5000, budget_month: "2026-12-01" },
    { id: "b2", category_id: "cat-food", amount: 2000, budget_month: "2026-12-01" },
  ];

  const summary = buildFinancialContextSummary(
    expenses,
    categories,
    budgets,
    "2026-12-07"
  );

  assert.equal(summary.totals.totalRecordCount, 3);
  assert.equal(summary.totals.lifetimeExpenseTotal, 650);
  assert.equal(summary.totals.lifetimeCreditTotal, 50);
  assert.equal(summary.monthlyRollup.length, 2);
  assert.equal(summary.currentMonthReport.overview.totalSpending, 150);
  assert.equal(summary.previousMonthReport.overview.totalSpending, 500);
  assert.equal(summary.budgets[0].spent, 150);
  assert.equal(summary.budgets[0].remaining, 4850);
  assert.equal(summary.budgets[1].scope, "Food & Drinks");
  assert.equal(summary.budgets[1].spent, 150);
  assert.equal(summary.recentTransactions.length, 3);
});

test("normalizeGeminiModel strips models/ prefix and defaults to gemini-3.5-flash-lite", () => {
  assert.equal(DEFAULT_GEMINI_MODEL, "gemini-3.5-flash-lite");
  assert.equal(normalizeGeminiModel(""), "gemini-3.5-flash-lite");
  assert.equal(
    normalizeGeminiModel("models/gemini-3.5-flash-lite"),
    "gemini-3.5-flash-lite"
  );
  assert.equal(
    normalizeGeminiModel("  gemini-3.5-flash-lite "),
    "gemini-3.5-flash-lite"
  );
});

test("askGeminiReportAssistant falls back to gemini-3.5-flash-lite if GEMINI_MODEL is deprecated", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_MODEL;
  const prevFetch = global.fetch;
  const requestedUrls = [];

  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-2.5-flash";
  global.fetch = async (url) => {
    requestedUrls.push(url);
    if (requestedUrls.length === 1) {
      return new Response(
        JSON.stringify({
          error: {
            message:
              "This model models/gemini-2.5-flash is no longer available to new users.",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: "Your total spending this month is ₹150." }],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const result = await askGeminiReportAssistant({
      question: "Summarize this month",
      history: [],
      financialContext: { totals: { lifetimeExpenseTotal: 150 } },
    });
    assert.equal(result.model, "gemini-3.5-flash-lite");
    assert.equal(result.answer, "Your total spending this month is ₹150.");
    assert.equal(requestedUrls.length, 2);
    assert.ok(requestedUrls[0].includes("/models/gemini-2.5-flash:generateContent"));
    assert.ok(
      requestedUrls[1].includes("/models/gemini-3.5-flash-lite:generateContent")
    );
  } finally {
    global.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = prevModel;
  }
});
