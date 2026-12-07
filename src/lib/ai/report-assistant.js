import { buildMonthlyReport } from "../../services/report-service.js";
import { formatINR, getKolkataDateString } from "../utils/format.js";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function normalizeGeminiModel(rawModel) {
  const cleaned = String(rawModel || "")
    .trim()
    .replace(/^models\//i, "");
  return cleaned || DEFAULT_GEMINI_MODEL;
}

/**
 * Builds a deterministic, read-only financial context summary from all user records
 * (expenses, categories, budgets) so Gemini answers strictly from verified data.
 */
export function buildFinancialContextSummary(
  expenses = [],
  categories = [],
  budgets = [],
  referenceDateStr
) {
  const todayStr = referenceDateStr || getKolkataDateString(new Date());
  const currentMonth = todayStr.slice(0, 7);

  const activeRecords = expenses
    .filter((tx) => !tx.deleted_at)
    .sort((a, b) => {
      const d = String(b.expense_date || "").localeCompare(String(a.expense_date || ""));
      if (d !== 0) return d;
      return String(b.expense_time || "").localeCompare(String(a.expense_time || ""));
    });

  const activeExpenses = activeRecords.filter(
    (tx) => (tx.transaction_type || "expense") === "expense"
  );
  const activeCredits = activeRecords.filter(
    (tx) => tx.transaction_type === "refund" || tx.transaction_type === "income"
  );

  const lifetimeExpenseTotal = activeExpenses.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );
  const lifetimeCreditTotal = activeCredits.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );

  // All-time monthly rollup
  const monthlyMap = new Map();
  for (const tx of activeExpenses) {
    const monthKey = String(tx.expense_date || "").slice(0, 7);
    if (!monthKey) continue;
    const prev = monthlyMap.get(monthKey) || { month: monthKey, total: 0, count: 0 };
    prev.total += Number(tx.amount) || 0;
    prev.count += 1;
    monthlyMap.set(monthKey, prev);
  }
  const monthlyRollup = Array.from(monthlyMap.values())
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((m) => ({
      month: m.month,
      total: Math.round(m.total * 100) / 100,
      count: m.count,
    }));

  // All-time category rollup
  const allTimeCatMap = new Map();
  for (const tx of activeExpenses) {
    const name = tx.category_name || tx.category_short_name || "Family & Others";
    const prev = allTimeCatMap.get(name) || { category: name, total: 0, count: 0 };
    prev.total += Number(tx.amount) || 0;
    prev.count += 1;
    allTimeCatMap.set(name, prev);
  }
  const allTimeCategories = Array.from(allTimeCatMap.values())
    .sort((a, b) => b.total - a.total)
    .map((c) => ({
      category: c.category,
      total: Math.round(c.total * 100) / 100,
      count: c.count,
    }));

  // Payment method rollup
  const paymentMap = new Map();
  for (const tx of activeExpenses) {
    const pm = tx.payment_method || "unknown";
    const prev = paymentMap.get(pm) || { method: pm, total: 0, count: 0 };
    prev.total += Number(tx.amount) || 0;
    prev.count += 1;
    paymentMap.set(pm, prev);
  }
  const paymentMethods = Array.from(paymentMap.values())
    .sort((a, b) => b.total - a.total)
    .map((p) => ({
      method: p.method,
      total: Math.round(p.total * 100) / 100,
      count: p.count,
    }));

  // Current & previous month reports
  const currentMonthReport = buildMonthlyReport(activeRecords, {
    mode: "current_month",
    referenceDateStr: todayStr,
  });
  const previousMonthReport = buildMonthlyReport(activeRecords, {
    mode: "previous_month",
    referenceDateStr: todayStr,
  });

  // Budgets summary (all configured months, highlighting current month)
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const currentMonthSpentByRoot = new Map();
  for (const tx of activeExpenses) {
    if (!String(tx.expense_date || "").startsWith(currentMonth)) continue;
    const key = tx.parent_category_id || tx.category_id;
    if (!key) continue;
    currentMonthSpentByRoot.set(
      key,
      (currentMonthSpentByRoot.get(key) || 0) + (Number(tx.amount) || 0)
    );
  }

  const budgetSummaries = budgets.map((b) => {
    const monthKey = String(b.budget_month || "").slice(0, 7);
    const limit = Number(b.amount) || 0;
    const isTotal = !b.category_id;
    const categoryName = isTotal
      ? "Overall Monthly Budget"
      : categoryNameById.get(b.category_id) || "Category";

    let spent = 0;
    if (monthKey === currentMonth) {
      spent = isTotal
        ? currentMonthReport.overview.totalSpending
        : currentMonthSpentByRoot.get(b.category_id) || 0;
    } else {
      const mExpenses = activeExpenses.filter((tx) =>
        String(tx.expense_date || "").startsWith(monthKey)
      );
      spent = isTotal
        ? mExpenses.reduce((s, tx) => s + (Number(tx.amount) || 0), 0)
        : mExpenses
            .filter(
              (tx) =>
                tx.category_id === b.category_id ||
                tx.parent_category_id === b.category_id
            )
            .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
    }

    const utilizationPct = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : null;
    return {
      month: monthKey,
      scope: categoryName,
      limit,
      spent: Math.round(spent * 100) / 100,
      remaining: Math.round((limit - spent) * 100) / 100,
      utilizationPct,
    };
  });

  // Compact transaction ledger (up to 250 most recent records for item-level Q&A)
  const recentLedger = activeRecords.slice(0, 250).map((tx) => ({
    date: tx.expense_date,
    time: (tx.expense_time || "").slice(0, 5),
    amount: Number(tx.amount) || 0,
    description: tx.description,
    category: tx.category_name || tx.category_short_name || "Family & Others",
    payment_method: tx.payment_method || "unknown",
    type: tx.transaction_type || "expense",
    source: tx.input_method || "manual",
  }));

  return {
    asOfDateIST: todayStr,
    currency: "INR",
    timezone: "Asia/Kolkata",
    totals: {
      totalRecordCount: activeRecords.length,
      expenseCount: activeExpenses.length,
      creditOrRefundCount: activeCredits.length,
      lifetimeExpenseTotal: Math.round(lifetimeExpenseTotal * 100) / 100,
      lifetimeCreditTotal: Math.round(lifetimeCreditTotal * 100) / 100,
      earliestDate:
        activeRecords.length > 0
          ? activeRecords[activeRecords.length - 1].expense_date
          : null,
      latestDate: activeRecords.length > 0 ? activeRecords[0].expense_date : null,
    },
    monthlyRollup,
    allTimeCategories,
    paymentMethods,
    currentMonthReport: {
      month: currentMonthReport.range.monthKey,
      overview: {
        totalSpending: currentMonthReport.overview.totalSpending,
        transactionCount: currentMonthReport.overview.transactionCount,
        averageDaily: currentMonthReport.overview.averageDaily,
        highestExpense: currentMonthReport.overview.highestExpense
          ? {
              description: currentMonthReport.overview.highestExpense.description,
              amount: Number(currentMonthReport.overview.highestExpense.amount),
              date: currentMonthReport.overview.highestExpense.expense_date,
            }
          : null,
      },
      comparisonWithPreviousMonth: currentMonthReport.comparison,
      categories: currentMonthReport.categoryAnalysis.filter((c) => c.total > 0),
      highestSpendingDay: currentMonthReport.highestSpendingDay,
    },
    previousMonthReport: {
      month: previousMonthReport.range.monthKey,
      overview: {
        totalSpending: previousMonthReport.overview.totalSpending,
        transactionCount: previousMonthReport.overview.transactionCount,
        averageDaily: previousMonthReport.overview.averageDaily,
      },
      categories: previousMonthReport.categoryAnalysis.filter((c) => c.total > 0),
    },
    budgets: budgetSummaries,
    categoriesConfigured: categories.map((c) => c.name),
    ledgerIncludedCount: recentLedger.length,
    ledgerTotalCount: activeRecords.length,
    recentTransactions: recentLedger,
  };
}

function buildSystemInstruction(contextSummary) {
  return `You are the read-only Personal AI Expense Assistant inside Personal AI Expense Tracker.
Today's date (Asia/Kolkata): ${contextSummary.asOfDateIST}.
Currency: INR (₹).

STRICT RULES:
1. READ-ONLY PURPOSE: You only analyze, summarize, and answer questions about the user's spending data. You cannot create, edit, or delete transactions, budgets, or categories—if the user asks you to add/edit/delete data, politely guide them to use the Add Expense button or Transactions/Budgets pages.
2. ACCURACY & ZERO HALLUCINATION: Rely STRICTLY on the verified JSON financial data provided below. Never invent transactions, amounts, dates, or percentages. Format rupee amounts clearly (e.g., ${formatINR(150)}).
3. EMPTY OR INSUFFICIENT DATA: If totalRecordCount is 0 or no data exists for the requested period/category, clearly state that no matching records exist yet.
4. BILINGUAL SUPPORT: Reply naturally in the same language the user uses (English, Tamil, or mixed Tanglish).
5. CONCISE & HELPFUL: Use clear bullet points and direct answers so the user gets immediate insight.

VERIFIED USER FINANCIAL DATA (JSON):
${JSON.stringify(contextSummary)}`;
}

async function requestGeminiGenerateContent({
  apiKey,
  model,
  systemInstruction,
  contents,
  signal,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig: {
        maxOutputTokens: 1024,
      },
    }),
    signal,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = payload?.error?.message || `Gemini API failed (${response.status})`;
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  const answer =
    payload?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text || "")
      .join("")
      .trim() || "";

  if (!answer) {
    throw new Error("Gemini returned an empty response. Please rephrase your question.");
  }

  return { answer, model };
}

/**
 * Calls Google Gemini API server-side to answer a user's spending question
 * using their verified financial context.
 */
export async function askGeminiReportAssistant({
  question,
  history = [],
  financialContext,
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add it to .env and Vercel Environment Variables."
    );
  }

  const model = normalizeGeminiModel(process.env.GEMINI_MODEL);
  const systemInstruction = buildSystemInstruction(financialContext);

  const contents = [];
  for (const turn of history.slice(-10)) {
    if (!turn || typeof turn.text !== "string" || !turn.text.trim()) continue;
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.text.trim().slice(0, 1500) }],
    });
  }
  contents.push({
    role: "user",
    parts: [{ text: question.trim() }],
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    let result;
    try {
      result = await requestGeminiGenerateContent({
        apiKey,
        model,
        systemInstruction,
        contents,
        signal: controller.signal,
      });
    } catch (err) {
      // Automatically recover if an older GEMINI_MODEL env var (e.g. gemini-2.5-flash)
      // was rejected as no longer available to new users.
      const isDeprecatedModelError =
        model !== DEFAULT_GEMINI_MODEL &&
        /no longer available/i.test(err?.message || "");
      if (!isDeprecatedModelError) {
        throw err;
      }
      result = await requestGeminiGenerateContent({
        apiKey,
        model: DEFAULT_GEMINI_MODEL,
        systemInstruction,
        contents,
        signal: controller.signal,
      });
    }

    return {
      answer: result.answer,
      model: result.model,
      generatedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
