"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  Download,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  Plus,
} from "lucide-react";
import { useExpenses } from "@/hooks/use-expenses";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { ReportAssistantChat } from "@/components/assistant/ReportAssistantChat";
import { buildMonthlyReport } from "@/services/report-service";
import { generateExpensesCsv } from "@/lib/utils/export-import";
import { formatDisplayDate, formatINR, getKolkataDateString } from "@/lib/utils/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils/cn";

const DailyReportChart = dynamic(
  () => import("./ReportsCharts").then((m) => m.DailyReportChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
    ),
  }
);

const CategoryComparisonChart = dynamic(
  () => import("./ReportsCharts").then((m) => m.CategoryComparisonChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
    ),
  }
);

function subscribeNoop() {
  return () => {};
}

function getClientTodayStr() {
  return getKolkataDateString(new Date());
}

const REPORT_MODES = [
  { id: "current_month", label: "Current Month" },
  { id: "previous_month", label: "Previous Month" },
  { id: "custom_month", label: "Custom Month" },
  { id: "custom_range", label: "Custom Range" },
];

export function ReportsView() {
  const { expenses, showFeedback } = useExpenses();
  const { openQuickAdd } = useQuickAdd();

  const todayStr = useSyncExternalStore(
    subscribeNoop,
    getClientTodayStr,
    () => "2026-01-01"
  );

  const [mode, setMode] = useState("current_month");
  const [customMonth, setCustomMonth] = useState(() => todayStr.slice(0, 7));
  const [customFrom, setCustomFrom] = useState(() => `${todayStr.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(() => todayStr);

  const report = useMemo(
    () =>
      buildMonthlyReport(expenses, {
        mode,
        customMonth,
        from: customFrom,
        to: customTo,
        referenceDateStr: todayStr,
      }),
    [expenses, mode, customMonth, customFrom, customTo, todayStr]
  );

  const handleExportCsv = () => {
    const activeInRange = expenses.filter(
      (tx) =>
        !tx.deleted_at &&
        tx.expense_date >= report.range.from &&
        tx.expense_date <= report.range.to
    );

    if (activeInRange.length === 0) {
      showFeedback("info", "No transactions in the selected period to export.");
      return;
    }

    const csv = generateExpensesCsv(activeInRange);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expense-report-${report.range.from}-to-${report.range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showFeedback("success", `Exported ${activeInRange.length} transactions as CSV.`);
  };

  const hasData = report.overview.transactionCount > 0;

  return (
    <div className="space-y-5">
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {REPORT_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                  mode === item.id
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </Button>
        </div>

        {mode === "custom_month" && (
          <div className="pt-2 border-t border-[#E2E8F0] max-w-xs">
            <label
              htmlFor="report-custom-month"
              className="block text-xs font-medium text-[#64748B] mb-1"
            >
              Select Month
            </label>
            <input
              id="report-custom-month"
              type="month"
              value={customMonth}
              onChange={(e) => setCustomMonth(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm bg-white"
            />
          </div>
        )}

        {mode === "custom_range" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div>
              <label
                htmlFor="report-from"
                className="block text-xs font-medium text-[#64748B] mb-1"
              >
                From Date
              </label>
              <input
                id="report-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="report-to"
                className="block text-xs font-medium text-[#64748B] mb-1"
              >
                To Date
              </label>
              <input
                id="report-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm bg-white"
              />
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        <Card className="p-4">
          <span className="text-xs font-medium text-[#64748B]">Total Spending</span>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
            {formatINR(report.overview.totalSpending)}
          </p>
        </Card>
        <Card className="p-4">
          <span className="text-xs font-medium text-[#64748B]">Transactions</span>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
            {report.overview.transactionCount}
          </p>
        </Card>
        <Card className="p-4">
          <span className="text-xs font-medium text-[#64748B]">Daily Average</span>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
            {formatINR(report.overview.averageDaily)}
          </p>
        </Card>
        <Card className="p-4">
          <span className="text-xs font-medium text-[#64748B]">Highest Expense</span>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
            {report.overview.highestExpense
              ? formatINR(report.overview.highestExpense.amount)
              : "—"}
          </p>
          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
            {report.overview.highestExpense?.description || "No data"}
          </p>
        </Card>
        <Card className="p-4 col-span-2 md:col-span-1">
          <span className="text-xs font-medium text-[#64748B]">Lowest Expense</span>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
            {report.overview.lowestExpense
              ? formatINR(report.overview.lowestExpense.amount)
              : "—"}
          </p>
          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
            {report.overview.lowestExpense?.description || "No data"}
          </p>
        </Card>
      </div>

      {!hasData ? (
        <Card className="p-5">
          <EmptyState
            icon={BarChart3}
            title="No spending records in this period"
            description="Record expenses first to unlock daily trend charts, category analysis, and month-over-month comparisons."
            action={
              <Button size="sm" onClick={() => openQuickAdd("voice")}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Record Expense
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Daily Spending Trend</CardTitle>
                  <CardDescription>
                    {report.highestSpendingDay
                      ? `Highest day: ${formatDisplayDate(report.highestSpendingDay.date)} (${formatINR(report.highestSpendingDay.amount)})`
                      : "Daily totals"}
                    {report.lowestSpendingDay
                      ? ` • Lowest active day: ${formatDisplayDate(report.lowestSpendingDay.date)} (${formatINR(report.lowestSpendingDay.amount)})`
                      : ""}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <DailyReportChart dailySeries={report.dailySeries} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Monthly Comparison</CardTitle>
                  <CardDescription>
                    Compared with {report.comparison.previousMonth}
                  </CardDescription>
                </div>
                {report.comparison.percentageChange !== null && (
                  <Badge
                    tone={
                      report.comparison.difference > 0 ? "danger" : "success"
                    }
                  >
                    {report.comparison.difference > 0 ? (
                      <TrendingUp className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <TrendingDown className="w-3 h-3" aria-hidden="true" />
                    )}
                    {report.comparison.difference > 0 ? "+" : ""}
                    {report.comparison.percentageChange}%
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <span className="text-xs text-[#64748B]">Previous Month</span>
                    <p className="mt-1 text-base font-bold tabular-nums text-[#0F172A]">
                      {formatINR(report.comparison.previousSpending)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <span className="text-xs text-[#64748B]">Difference</span>
                    <p
                      className={`mt-1 text-base font-bold tabular-nums ${
                        report.comparison.difference > 0
                          ? "text-[#DC2626]"
                          : "text-[#16A34A]"
                      }`}
                    >
                      {report.comparison.difference > 0 ? "+" : ""}
                      {formatINR(report.comparison.difference)}
                    </p>
                  </div>
                </div>
                <CategoryComparisonChart categoryAnalysis={report.categoryAnalysis} />
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Category Analysis</CardTitle>
                  <CardDescription>
                    Spending share and change vs previous month
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                      <th className="py-2 font-medium">Category</th>
                      <th className="py-2 font-medium text-right">Current</th>
                      <th className="py-2 font-medium text-right">Share</th>
                      <th className="py-2 font-medium text-right">Previous</th>
                      <th className="py-2 font-medium text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.categoryAnalysis.map((cat) => (
                      <tr key={cat.name}>
                        <td className="py-2.5 font-medium text-[#0F172A]">
                          {cat.name}
                        </td>
                        <td className="py-2.5 text-right tabular-nums font-semibold">
                          {formatINR(cat.total)}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-[#64748B]">
                          {cat.percentageOfTotal}%
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-[#64748B]">
                          {formatINR(cat.previousTotal)}
                        </td>
                        <td
                          className={`py-2.5 text-right tabular-nums font-medium ${
                            cat.difference > 0
                              ? "text-[#DC2626]"
                              : cat.difference < 0
                                ? "text-[#16A34A]"
                                : "text-[#64748B]"
                          }`}
                        >
                          {cat.difference > 0 ? "+" : ""}
                          {formatINR(cat.difference)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Data-Driven Insights</CardTitle>
                  <CardDescription>
                    Verified patterns from your real records
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.insights.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    More transaction history is needed before generating comparisons.
                  </p>
                ) : (
                  report.insights.map((insight) => (
                    <div
                      key={insight.title}
                      className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                        <Lightbulb className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                        <span>{insight.title}</span>
                      </div>
                      <p className="text-xs text-[#475569] leading-relaxed">
                        {insight.detail}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <ReportAssistantChat />
    </div>
  );
}
