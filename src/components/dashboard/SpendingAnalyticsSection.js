"use client";

import dynamic from "next/dynamic";
import { useState, useMemo } from "react";
import { BarChart3, PieChart, TrendingUp, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { buildDashboardChartSeries } from "@/services/report-service";
import { formatINR } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const SpendingTrendChart = dynamic(
  () => import("./DashboardCharts").then((m) => m.SpendingTrendChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-60 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
    ),
  }
);

const CategoryPieChart = dynamic(
  () => import("./DashboardCharts").then((m) => m.CategoryPieChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-44 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse" />
    ),
  }
);

const CHART_VIEWS = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly Trend" },
];

export function SpendingAnalyticsSection({ stats, expenses = [], todayStr }) {
  const [chartView, setChartView] = useState("daily");
  const { openQuickAdd } = useQuickAdd();
  const hasTransactions = stats.transactionCount > 0;
  const maxCategoryTotal = stats.categoryBreakdown[0]?.total || 1;

  const chartSeries = useMemo(
    () => buildDashboardChartSeries(expenses, stats.activeRange, todayStr),
    [expenses, stats.activeRange, todayStr]
  );

  return (
    <section aria-label="Spending analytics" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Spending Analytics</CardTitle>
            <CardDescription>
              Daily, weekly, and monthly expenditure trends ({stats.activeRange.label})
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F5F9]">
            {CHART_VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setChartView(view.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer",
                  chartView === view.id
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-[#64748B] hover:text-[#0F172A]"
                )}
              >
                {view.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>Average Daily Expenditure</span>
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-[#0F172A] tabular-nums">
                {formatINR(stats.averageDaily)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Calculated from actual records in range
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>Highest Spending Category</span>
                <PieChart className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-[#0F172A] truncate">
                {stats.highestCategory ? stats.highestCategory.name : "No data yet"}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {stats.highestCategory
                  ? `${formatINR(stats.highestCategory.total)} (${stats.highestCategory.count} entries)`
                  : "Record an expense to calculate"}
              </p>
            </div>
          </div>

          {!hasTransactions ? (
            <EmptyState
              icon={BarChart3}
              title={`No ${chartView} spending data yet`}
              description="Charts render automatically from your recorded transactions—no simulated figures are shown."
              action={
                <Button size="sm" onClick={() => openQuickAdd("voice")}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Record First Expense
                </Button>
              }
            />
          ) : (
            <SpendingTrendChart view={chartView} series={chartSeries} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>Share of spending by category</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {stats.categoryBreakdown.length === 0 ? (
            <EmptyState
              icon={PieChart}
              title="No category totals yet"
              description="Your category distribution will appear here as expenses are saved."
              className="py-12"
            />
          ) : (
            <div className="space-y-4">
              <CategoryPieChart categories={stats.categoryBreakdown} />
              <ul className="space-y-3">
                {stats.categoryBreakdown.map((cat) => {
                  const share =
                    stats.filteredTotal > 0
                      ? Math.round((cat.total / stats.filteredTotal) * 100)
                      : 0;
                  const widthPct = Math.max(6, Math.round((cat.total / maxCategoryTotal) * 100));
                  return (
                    <li key={cat.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-medium text-[#0F172A] truncate">
                          {cat.name}
                        </span>
                        <span className="font-semibold text-[#0F172A] tabular-nums shrink-0">
                          {formatINR(cat.total)}{" "}
                          <span className="text-xs font-normal text-[#64748B]">
                            ({share}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2563EB]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
