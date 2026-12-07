"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import {
  Mic,
  Plus,
  Sparkles,
  IndianRupee,
  Wifi,
  WifiOff,
  LogIn,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { PAGE_TITLES } from "@/lib/constants/navigation";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { useAssistant } from "@/components/assistant/AssistantDrawerProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useExpenses } from "@/hooks/use-expenses";
import { formatDisplayDate, getKolkataDateString } from "@/lib/utils/format";

function subscribeNoop() {
  return () => {};
}

function getClientDateSnapshot() {
  return formatDisplayDate(getKolkataDateString(new Date()));
}

export function TopBar() {
  const pathname = usePathname();
  const { openQuickAdd } = useQuickAdd();
  const { openAssistant } = useAssistant();
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const { user: rawUser, signOut } = useAuth();
  const user = hydrated ? rawUser : null;
  const isOnline = useOnlineStatus();
  const { sync } = useExpenses();

  const todayLabel = useSyncExternalStore(
    subscribeNoop,
    getClientDateSnapshot,
    () => ""
  );

  const matchedKey = Object.keys(PAGE_TITLES).find(
    (key) => pathname === key || pathname.startsWith(`${key}/`)
  );
  const meta = PAGE_TITLES[matchedKey] || {
    title: "Personal AI Expense Tracker",
    subtitle: "Spend money. Speak naturally. Automatically record it.",
  };

  const pendingOrFailed = sync.pendingCount + sync.failedCount;

  return (
    <header className="sticky top-0 z-20 bg-[#F8FAFC]/90 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="lg:hidden w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0"
            aria-label="Go to Dashboard"
          >
            <IndianRupee className="w-4 h-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-[#0F172A] truncate">
              {meta.title}
            </h1>
            <p className="hidden sm:block text-xs text-[#64748B] truncate">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {todayLabel && (
            <span className="hidden md:inline-flex items-center text-xs text-[#64748B] bg-white border border-[#E2E8F0] px-2.5 py-1 rounded-full">
              {todayLabel}
            </span>
          )}

          <Badge tone={isOnline ? "success" : "warning"}>
            {isOnline ? (
              <>
                <Wifi className="w-3 h-3" aria-hidden="true" />
                <span className="hidden sm:inline">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3" aria-hidden="true" />
                <span>Offline</span>
              </>
            )}
          </Badge>

          {user && (
            <button
              type="button"
              onClick={() => sync.triggerSync({ force: true })}
              disabled={!isOnline || sync.syncing}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer"
              title={
                sync.syncing
                  ? "Synchronizing..."
                  : pendingOrFailed > 0
                    ? `${pendingOrFailed} item(s) waiting to sync`
                    : "All records synced"
              }
            >
              <RefreshCw
                className={`w-3 h-3 ${sync.syncing ? "animate-spin text-[#2563EB]" : "text-[#64748B]"}`}
                aria-hidden="true"
              />
              <span>
                {sync.syncing
                  ? "Syncing"
                  : sync.failedCount > 0
                    ? `${sync.failedCount} failed`
                    : sync.pendingCount > 0
                      ? `${sync.pendingCount} pending`
                      : "Synced"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={openAssistant}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            title="Ask AI Spending Assistant"
            aria-label="Ask AI Spending Assistant"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>

          <Button
            variant="soft"
            size="sm"
            onClick={() => openQuickAdd("voice")}
            className="hidden sm:inline-flex"
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            Voice
          </Button>

          <Button
            size="sm"
            onClick={() => openQuickAdd("manual")}
            className="hidden sm:inline-flex"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Expense
          </Button>

          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="lg:hidden inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              <span className="hidden xs:inline">Sign out</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="lg:hidden inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#2563EB]"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
