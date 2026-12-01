import { getDateRangeForPreset, getKolkataDateString } from "./format.js";

/**
 * Counts inclusive calendar days between two YYYY-MM-DD strings.
 * @param {string} from
 * @param {string} to
 * @returns {number}
 */
export function countInclusiveDays(from, to) {
  if (!from || !to) return 1;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  const diffDays = Math.floor((end - start) / 86400000) + 1;
  return Math.max(1, diffDays);
}

/**
 * Calculates all dashboard overview metrics strictly from actual transaction records.
 * Never fabricates numbers when transactions are empty.
 *
 * @param {Array<Object>} transactions
 * @param {{ monthlyBudget?: number|null, preset?: string, customFrom?: string, customTo?: string, referenceDate?: Date }} [options]
 */
export function calculateDashboardStats(transactions = [], options = {}) {
  const referenceDate = options.referenceDate || new Date();
  const todayStr = options.referenceDateStr || getKolkataDateString(referenceDate);
  const weekRange = getDateRangeForPreset("week", {
    referenceDate,
    referenceDateStr: todayStr,
  });
  const monthRange = getDateRangeForPreset("month", {
    referenceDate,
    referenceDateStr: todayStr,
  });
  const activeRange = getDateRangeForPreset(options.preset || "month", {
    from: options.customFrom,
    to: options.customTo,
    referenceDate,
    referenceDateStr: todayStr,
  });

  // Only active non-deleted expense transactions contribute to spending totals
  const activeExpenses = transactions.filter(
    (tx) => !tx.deleted_at && (tx.transaction_type || "expense") === "expense"
  );

  let todayTotal = 0;
  let weekTotal = 0;
  let monthTotal = 0;

  for (const tx of activeExpenses) {
    const amount = Number(tx.amount) || 0;
    const d = tx.expense_date;
    if (!d) continue;
    if (d === todayStr) todayTotal += amount;
    if (d >= weekRange.from && d <= weekRange.to) weekTotal += amount;
    if (d >= monthRange.from && d <= monthRange.to) monthTotal += amount;
  }

  const filteredTransactions = activeExpenses.filter(
    (tx) => tx.expense_date >= activeRange.from && tx.expense_date <= activeRange.to
  );

  const filteredTotal = filteredTransactions.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );

  const daysInRange = countInclusiveDays(activeRange.from, activeRange.to);
  const averageDaily = filteredTransactions.length > 0 ? filteredTotal / daysInRange : 0;

  // Category totals in active range
  const categoryMap = new Map();
  for (const tx of filteredTransactions) {
    const name = tx.category_name || tx.category || "Family & Others";
    const prev = categoryMap.get(name) || { name, total: 0, count: 0 };
    prev.total += Number(tx.amount) || 0;
    prev.count += 1;
    categoryMap.set(name, prev);
  }

  const categoryBreakdown = Array.from(categoryMap.values()).sort(
    (a, b) => b.total - a.total
  );

  const highestCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0] : null;

  const monthlyBudget =
    options.monthlyBudget !== null &&
    options.monthlyBudget !== undefined &&
    Number.isFinite(Number(options.monthlyBudget)) &&
    Number(options.monthlyBudget) > 0
      ? Number(options.monthlyBudget)
      : null;

  const remainingBudget =
    monthlyBudget !== null ? monthlyBudget - monthTotal : null;

  const recentTransactions = [...transactions]
    .filter((tx) => !tx.deleted_at)
    .sort((a, b) => {
      const dateCmp = String(b.expense_date || "").localeCompare(String(a.expense_date || ""));
      if (dateCmp !== 0) return dateCmp;
      return String(b.expense_time || "").localeCompare(String(a.expense_time || ""));
    })
    .slice(0, 8);

  return {
    todayTotal,
    weekTotal,
    monthTotal,
    filteredTotal,
    transactionCount: filteredTransactions.length,
    totalSavedCount: transactions.filter((tx) => !tx.deleted_at).length,
    monthlyBudget,
    remainingBudget,
    averageDaily,
    highestCategory,
    categoryBreakdown,
    recentTransactions,
    activeRange,
  };
}
