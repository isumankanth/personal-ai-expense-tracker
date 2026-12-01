"use client";

import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Hash,
  Target,
  PiggyBank,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatINR, formatIndianNumber } from "@/lib/utils/format";

export function OverviewCards({ stats }) {
  const cards = [
    {
      label: "Today",
      value: formatINR(stats.todayTotal),
      helper: "Expenses recorded today",
      icon: CalendarCheck,
    },
    {
      label: "This Week",
      value: formatINR(stats.weekTotal),
      helper: "Monday to today",
      icon: CalendarDays,
    },
    {
      label: "This Month",
      value: formatINR(stats.monthTotal),
      helper: "Current month total",
      icon: CalendarRange,
    },
    {
      label: "Transactions",
      value: formatIndianNumber(stats.transactionCount),
      helper: `In ${stats.activeRange.label.toLowerCase()}`,
      icon: Hash,
    },
    {
      label: "Monthly Budget",
      value:
        stats.monthlyBudget !== null ? formatINR(stats.monthlyBudget) : "Not set",
      helper:
        stats.monthlyBudget !== null ? (
          "Configured monthly limit"
        ) : (
          <Link href="/budgets" className="text-[#2563EB] hover:underline">
            Set a monthly budget
          </Link>
        ),
      icon: Target,
    },
    {
      label: "Remaining Budget",
      value:
        stats.remainingBudget !== null ? formatINR(stats.remainingBudget) : "—",
      helper:
        stats.remainingBudget !== null
          ? stats.remainingBudget >= 0
            ? "Available for this month"
            : "Over monthly budget"
          : "Configure budget to track",
      icon: PiggyBank,
      tone:
        stats.remainingBudget !== null && stats.remainingBudget < 0
          ? "text-[#DC2626]"
          : "text-[#0F172A]",
    },
  ];

  return (
    <section aria-label="Spending overview">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B]">
                  {item.label}
                </span>
                <span className="w-7 h-7 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B]">
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-3">
                <p
                  className={`text-lg sm:text-xl font-bold tracking-tight tabular-nums ${
                    item.tone || "text-[#0F172A]"
                  }`}
                >
                  {item.value}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B] leading-snug">
                  {item.helper}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
