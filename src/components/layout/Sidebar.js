"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Plus, Mic, Sparkles, IndianRupee, LogIn, LogOut, RefreshCw } from "lucide-react";
import { DESKTOP_NAV_ITEMS } from "@/lib/constants/navigation";
import { NavIcon } from "@/components/ui/NavIcon";
import { Button } from "@/components/ui/Button";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { useAssistant } from "@/components/assistant/AssistantDrawerProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { useExpenses } from "@/hooks/use-expenses";
import { cn } from "@/lib/utils/cn";

function subscribeNoop() {
  return () => {};
}

export function Sidebar() {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const { openQuickAdd } = useQuickAdd();
  const { openAssistant } = useAssistant();
  const { user: rawUser, loading: rawLoading, signOut } = useAuth();
  const { sync } = useExpenses();

  const user = hydrated ? rawUser : null;
  const loading = hydrated ? rawLoading : false;

  const displayLabel =
    user?.user_metadata?.display_name || user?.email || "Signed in";

  return (
    <aside
      className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#E2E8F0] z-30"
      aria-label="Primary navigation"
    >
      <div className="px-5 h-16 flex items-center gap-2.5 border-b border-[#E2E8F0]">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 focus-visible:outline-2 rounded-lg"
        >
          <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
            <IndianRupee className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold text-[#0F172A] tracking-tight">
              Expense AI
            </span>
            <span className="block text-[11px] text-[#64748B]">
              Tamil &amp; English
            </span>
          </div>
        </Link>
      </div>

      <div className="p-4 space-y-2 border-b border-[#E2E8F0]">
        <Button
          onClick={() => openQuickAdd("manual")}
          className="w-full justify-center"
          size="md"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Expense
        </Button>
        <Button
          onClick={() => openQuickAdd("voice")}
          variant="soft"
          className="w-full justify-center"
          size="sm"
        >
          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
          Speak Expense
        </Button>
        <Button
          onClick={openAssistant}
          variant="secondary"
          className="w-full justify-center"
          size="sm"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
          Ask AI Assistant
        </Button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {DESKTOP_NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#EFF6FF] text-[#2563EB]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <NavIcon
                name={item.icon}
                className={cn(
                  "w-4 h-4 shrink-0",
                  isActive ? "text-[#2563EB]" : "text-[#64748B]"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E2E8F0] space-y-3">
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#0F172A]">
              {user ? "Local + Cloud Sync" : "Local-first mode"}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 font-medium",
                !sync.isOnline
                  ? "text-[#D97706]"
                  : sync.failedCount > 0
                    ? "text-[#DC2626]"
                    : "text-[#16A34A]"
              )}
            >
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  !sync.isOnline
                    ? "bg-[#D97706]"
                    : sync.failedCount > 0
                      ? "bg-[#DC2626]"
                      : "bg-[#16A34A]"
                )}
              />
              {loading
                ? "Checking"
                : !sync.isOnline
                  ? "Offline"
                  : sync.syncing
                    ? "Syncing"
                    : sync.failedCount > 0
                      ? `${sync.failedCount} failed`
                      : sync.pendingCount > 0
                        ? `${sync.pendingCount} pending`
                        : user
                          ? "Synced"
                          : "Ready"}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] truncate">
            {user ? displayLabel : "IndexedDB ready • Sign in to sync"}
          </p>
          {user && (
            <button
              type="button"
              onClick={() => sync.triggerSync({ force: true })}
              disabled={!sync.isOnline || sync.syncing}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${sync.syncing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Sync now
            </button>
          )}
        </div>

        {user ? (
          <button
            type="button"
            onClick={signOut}
            className="flex items-center justify-center gap-2 w-full h-9 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
            Sign out
          </button>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 w-full h-9 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
            Sign in / Sync Account
          </Link>
        )}
      </div>
    </aside>
  );
}
