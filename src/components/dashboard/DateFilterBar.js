"use client";

import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "previous_month", label: "Previous month" },
  { id: "custom", label: "Custom range" },
];

export function DateFilterBar({
  preset,
  onPresetChange,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange,
  rangeLabel,
}) {
  return (
    <div className="flex flex-col gap-3 bg-white border border-[#E2E8F0] rounded-2xl p-3 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
          role="group"
          aria-label="Date range filter"
        >
          {PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onPresetChange(item.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                  active
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                )}
                aria-pressed={active}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B] shrink-0">
          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{rangeLabel}</span>
        </div>
      </div>

      {preset === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
          <div>
            <label
              htmlFor="dashboard-from-date"
              className="block text-xs font-medium text-[#64748B] mb-1"
            >
              From date
            </label>
            <input
              id="dashboard-from-date"
              type="date"
              value={customFrom}
              onChange={(e) => onCustomFromChange(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0F172A] bg-white"
            />
          </div>
          <div>
            <label
              htmlFor="dashboard-to-date"
              className="block text-xs font-medium text-[#64748B] mb-1"
            >
              To date
            </label>
            <input
              id="dashboard-to-date"
              type="date"
              value={customTo}
              onChange={(e) => onCustomToChange(e.target.value)}
              className="w-full h-9 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#0F172A] bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
