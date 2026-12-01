"use client";

import Link from "next/link";
import { Plus, Mic, Receipt, BarChart3, Wallet } from "lucide-react";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";

export function QuickActions() {
  const { openQuickAdd } = useQuickAdd();

  return (
    <section aria-label="Quick actions" className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
      <button
        type="button"
        onClick={() => openQuickAdd("text")}
        className="flex items-center gap-2.5 p-3 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors text-left shadow-xs cursor-pointer"
      >
        <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
          <Plus className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-semibold truncate">
            Add Expense
          </span>
          <span className="block text-[11px] text-white/80 truncate">
            Text or manual
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => openQuickAdd("voice")}
        className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#2563EB] transition-colors text-left cursor-pointer"
      >
        <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
          <Mic className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
            Voice Entry
          </span>
          <span className="block text-[11px] text-[#64748B] truncate">
            Tamil &amp; English
          </span>
        </div>
      </button>

      <Link
        href="/transactions"
        className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] transition-colors text-left"
      >
        <span className="w-8 h-8 rounded-lg bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
          <Receipt className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
            Transactions
          </span>
          <span className="block text-[11px] text-[#64748B] truncate">
            Full history
          </span>
        </div>
      </Link>

      <Link
        href="/reports"
        className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] transition-colors text-left"
      >
        <span className="w-8 h-8 rounded-lg bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
            Monthly Report
          </span>
          <span className="block text-[11px] text-[#64748B] truncate">
            Trends &amp; CSV
          </span>
        </div>
      </Link>

      <Link
        href="/budgets"
        className="col-span-2 sm:col-span-1 flex items-center gap-2.5 p-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] transition-colors text-left"
      >
        <span className="w-8 h-8 rounded-lg bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
          <Wallet className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <span className="block text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
            Manage Budgets
          </span>
          <span className="block text-[11px] text-[#64748B] truncate">
            Limits &amp; alerts
          </span>
        </div>
      </Link>
    </section>
  );
}
