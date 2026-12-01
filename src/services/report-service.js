import { countInclusiveDays } from "../lib/utils/dashboard-stats.js";
import {
  formatDisplayDate,
  formatINR,
  getDateRangeForPreset,
  getKolkataDateString,
} from "../lib/utils/format.js";

function shiftMonth(yyyyMm, delta) {
  const [y, m] = yyyyMm.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function getMonthBounds(yyyyMm) {
  const [y, m] = yyyyMm.split("-").map(Number);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDate = new Date(Date.UTC(y, m, 0));
  return {
    from: first,
    to: lastDate.toISOString().slice(0, 10),
  };
}

export function resolveReportRange(options = {}) {
  const referenceDateStr =
    options.referenceDateStr || getKolkataDateString(options.referenceDate || new Date());
  const currentMonth = referenceDateStr.slice(0, 7);
  const mode = options.mode || "current_month";

  if (mode === "previous_month") {
    const prevMonth = shiftMonth(currentMonth, -1);
    const bounds = getMonthBounds(prevMonth);
    return {
      mode,
      from: bounds.from,
      to: bounds.to,
      monthKey: prevMonth,
      label: prevMonth,
      comparisonMonthKey: shiftMonth(prevMonth, -1),
    };
  }

  if (mode === "custom_month" && /^\d{4}-\d{2}$/.test(options.customMonth || "")) {
    const bounds = getMonthBounds(options.customMonth);
    return {
      mode,
      from: bounds.from,
      to: bounds.to,
      monthKey: options.customMonth,
      label: options.customMonth,
      comparisonMonthKey: shiftMonth(options.customMonth, -1),
    };
  }

  if (mode === "custom_range" && options.from && options.to) {
    const start = options.from <= options.to ? options.from : options.to;
    const end = options.from <= options.to ? options.to : options.from;
    return {
      mode,
      from: start,
      to: end,
      monthKey: start.slice(0, 7),
      label: `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`,
      comparisonMonthKey: shiftMonth(start.slice(0, 7), -1),
    };
  }

  // Default: current_month (full calendar month bounds for month comparison)
  const bounds = getMonthBounds(currentMonth);
  return {
    mode: "current_month",
    from: bounds.from,
    to: bounds.to,
    monthKey: currentMonth,
    label: currentMonth,
    comparisonMonthKey: shiftMonth(currentMonth, -1),
  };
}

/**
 * Builds daily, weekly, and monthly Recharts series for the Dashboard.
 */
export function buildDashboardChartSeries(expenses = [], activeRange, referenceDateStr) {
  const active = expenses.filter(
    (tx) => !tx.deleted_at && (tx.transaction_type || "expense") === "expense"
  );

  // 1. Daily series within activeRange
  const dailyTotals = new Map();
  for (const tx of active) {
    if (tx.expense_date >= activeRange.from && tx.expense_date <= activeRange.to) {
      dailyTotals.set(
        tx.expense_date,
        (dailyTotals.get(tx.expense_date) || 0) + (Number(tx.amount) || 0)
      );
    }
  }

  const dailySeries = [];
  const startMs = Date.parse(`${activeRange.from}T00:00:00Z`);
  const endMs = Date.parse(`${activeRange.to}T00:00:00Z`);
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
    const totalDays = Math.min(62, Math.floor((endMs - startMs) / 86400000) + 1);
    for (let i = 0; i < totalDays; i += 1) {
      const d = new Date(startMs + i * 86400000).toISOString().slice(0, 10);
      dailySeries.push({
        date: d,
        label: d.slice(5),
        amount: Math.round((dailyTotals.get(d) || 0) * 100) / 100,
      });
    }
  }

  // 2. Weekly series (last 6 weeks ending on referenceDateStr)
  const refStr = referenceDateStr || getKolkataDateString(new Date());
  const currentWeekBounds = getDateRangeForPreset("week", { referenceDateStr: refStr });
  const weekStartMs = Date.parse(`${currentWeekBounds.from}T00:00:00Z`);
  const weeklySeries = [];
  for (let w = 5; w >= 0; w -= 1) {
    const wStart = new Date(weekStartMs - w * 7 * 86400000).toISOString().slice(0, 10);
    const wEnd = new Date(weekStartMs - w * 7 * 86400000 + 6 * 86400000)
      .toISOString()
      .slice(0, 10);
    let total = 0;
    for (const tx of active) {
      if (tx.expense_date >= wStart && tx.expense_date <= wEnd) {
        total += Number(tx.amount) || 0;
      }
    }
    weeklySeries.push({
      label: w === 0 ? "This Wk" : wStart.slice(5),
      amount: Math.round(total * 100) / 100,
    });
  }

  // 3. Monthly trend (last 6 months)
  const currentMonth = refStr.slice(0, 7);
  const monthlySeries = [];
  for (let m = 5; m >= 0; m -= 1) {
    const monthKey = shiftMonth(currentMonth, -m);
    const bounds = getMonthBounds(monthKey);
    let total = 0;
    for (const tx of active) {
      if (tx.expense_date >= bounds.from && tx.expense_date <= bounds.to) {
        total += Number(tx.amount) || 0;
      }
    }
    monthlySeries.push({
      month: monthKey,
      label: monthKey,
      amount: Math.round(total * 100) / 100,
    });
  }

  return {
    dailySeries,
    weeklySeries,
    monthlySeries,
  };
}

/**
 * Generates comprehensive monthly analytics, comparison, and conservative insights.
 */
export function buildMonthlyReport(expenses = [], options = {}) {
  const referenceDateStr =
    options.referenceDateStr || getKolkataDateString(options.referenceDate || new Date());
  const range = resolveReportRange({ ...options, referenceDateStr });
  const comparisonBounds = getMonthBounds(range.comparisonMonthKey);

  const activeExpenses = expenses.filter(
    (tx) => !tx.deleted_at && (tx.transaction_type || "expense") === "expense"
  );

  const currentItems = activeExpenses.filter(
    (tx) => tx.expense_date >= range.from && tx.expense_date <= range.to
  );

  const previousItems = activeExpenses.filter(
    (tx) =>
      tx.expense_date >= comparisonBounds.from && tx.expense_date <= comparisonBounds.to
  );

  const totalSpending = currentItems.reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const previousSpending = previousItems.reduce(
    (s, tx) => s + (Number(tx.amount) || 0),
    0
  );

  const transactionCount = currentItems.length;
  const effectiveEnd =
    range.to > referenceDateStr && range.from <= referenceDateStr
      ? referenceDateStr
      : range.to;
  const elapsedDays = countInclusiveDays(range.from, effectiveEnd);
  const averageDaily = transactionCount > 0 ? totalSpending / elapsedDays : 0;

  let highestExpense = null;
  let lowestExpense = null;
  for (const tx of currentItems) {
    const amt = Number(tx.amount) || 0;
    if (!highestExpense || amt > Number(highestExpense.amount)) {
      highestExpense = tx;
    }
    if (!lowestExpense || amt < Number(lowestExpense.amount)) {
      lowestExpense = tx;
    }
  }

  // Category totals for current & previous periods
  const currCatMap = new Map();
  for (const tx of currentItems) {
    const name = tx.category_short_name || tx.category_name || "Family & Others";
    const prev = currCatMap.get(name) || {
      name,
      color: tx.category_color || "#2563EB",
      total: 0,
      count: 0,
    };
    prev.total += Number(tx.amount) || 0;
    prev.count += 1;
    currCatMap.set(name, prev);
  }

  const prevCatMap = new Map();
  for (const tx of previousItems) {
    const name = tx.category_short_name || tx.category_name || "Family & Others";
    prevCatMap.set(name, (prevCatMap.get(name) || 0) + (Number(tx.amount) || 0));
  }

  const allCategoryNames = new Set([
    ...currCatMap.keys(),
    ...prevCatMap.keys(),
  ]);

  const categoryAnalysis = Array.from(allCategoryNames)
    .map((name) => {
      const curr = currCatMap.get(name);
      const currentTotal = curr?.total || 0;
      const previousTotal = prevCatMap.get(name) || 0;
      const diff = currentTotal - previousTotal;
      const pctOfTotal = totalSpending > 0 ? (currentTotal / totalSpending) * 100 : 0;
      const changePct =
        previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : null;

      return {
        name,
        color: curr?.color || "#64748B",
        total: Math.round(currentTotal * 100) / 100,
        previousTotal: Math.round(previousTotal * 100) / 100,
        difference: Math.round(diff * 100) / 100,
        changePct: changePct !== null ? Math.round(changePct * 10) / 10 : null,
        percentageOfTotal: Math.round(pctOfTotal * 10) / 10,
        count: curr?.count || 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  // Daily trend within report range
  const dailyMap = new Map();
  for (const tx of currentItems) {
    dailyMap.set(
      tx.expense_date,
      (dailyMap.get(tx.expense_date) || 0) + (Number(tx.amount) || 0)
    );
  }

  const dailySeries = [];
  const startMs = Date.parse(`${range.from}T00:00:00Z`);
  const endMs = Date.parse(`${range.to}T00:00:00Z`);
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
    const days = Math.min(93, Math.floor((endMs - startMs) / 86400000) + 1);
    for (let i = 0; i < days; i += 1) {
      const d = new Date(startMs + i * 86400000).toISOString().slice(0, 10);
      dailySeries.push({
        date: d,
        label: d.slice(5),
        amount: Math.round((dailyMap.get(d) || 0) * 100) / 100,
      });
    }
  }

  const nonZeroDays = Array.from(dailyMap.entries()).map(([date, amount]) => ({
    date,
    amount,
  }));
  nonZeroDays.sort((a, b) => b.amount - a.amount);

  const highestSpendingDay = nonZeroDays.length > 0 ? nonZeroDays[0] : null;
  const lowestSpendingDay =
    nonZeroDays.length > 0 ? nonZeroDays[nonZeroDays.length - 1] : null;

  // Month-over-month comparison
  const spendingDiff = totalSpending - previousSpending;
  const spendingChangePct =
    previousSpending > 0 ? ((totalSpending - previousSpending) / previousSpending) * 100 : null;

  // Insights (strictly gated against insufficient data)
  const insights = [];
  const activeCategories = categoryAnalysis.filter((c) => c.total > 0);
  if (transactionCount > 0 && activeCategories.length > 0) {
    const topCat = activeCategories[0];
    insights.push({
      title: "Highest Spending Category",
      detail: `${topCat.name} accounts for ${formatINR(topCat.total)} (${topCat.percentageOfTotal}% of spending).`,
    });

    const mostFrequent = [...activeCategories].sort((a, b) => b.count - a.count)[0];
    if (mostFrequent && mostFrequent.count >= 2) {
      insights.push({
        title: "Most Frequent Category",
        detail: `${mostFrequent.name} had ${mostFrequent.count} recorded transactions in this period.`,
      });
    }

    if (highestSpendingDay) {
      insights.push({
        title: "Most Expensive Day",
        detail: `${formatDisplayDate(highestSpendingDay.date)} had the highest daily total at ${formatINR(highestSpendingDay.amount)}.`,
      });
    }

    // Unusual spending detection only when sufficient historical baseline exists
    if (previousItems.length >= 3 && previousSpending > 0 && spendingChangePct !== null) {
      if (spendingChangePct >= 25) {
        insights.push({
          title: "Spending Increase Detected",
          detail: `Spending is ${Math.round(spendingChangePct)}% higher than ${range.comparisonMonthKey} (${formatINR(previousSpending)}).`,
        });
      } else if (spendingChangePct <= -20) {
        insights.push({
          title: "Spending Reduction",
          detail: `Spending is ${Math.abs(Math.round(spendingChangePct))}% lower than ${range.comparisonMonthKey} (${formatINR(previousSpending)}).`,
        });
      }
    }
  }

  return {
    range,
    overview: {
      totalSpending: Math.round(totalSpending * 100) / 100,
      transactionCount,
      averageDaily: Math.round(averageDaily * 100) / 100,
      highestExpense,
      lowestExpense,
    },
    categoryAnalysis,
    dailySeries,
    highestSpendingDay,
    lowestSpendingDay,
    comparison: {
      previousMonth: range.comparisonMonthKey,
      previousSpending: Math.round(previousSpending * 100) / 100,
      difference: Math.round(spendingDiff * 100) / 100,
      percentageChange:
        spendingChangePct !== null ? Math.round(spendingChangePct * 10) / 10 : null,
      hasBaseline: previousItems.length > 0,
    },
    insights,
  };
}
