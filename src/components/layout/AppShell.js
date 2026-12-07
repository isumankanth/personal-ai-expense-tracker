"use client";

import { Suspense } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ExpenseDataProvider, useExpenses } from "@/hooks/use-expenses";
import { QuickAddProvider } from "@/components/expenses/QuickAddProvider";
import { QuickAddModal } from "@/components/expenses/QuickAddModal";
import { AssistantDrawerProvider } from "@/components/assistant/AssistantDrawerProvider";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { PwaManager } from "@/components/pwa/PwaManager";
import { cn } from "@/lib/utils/cn";

function FeedbackToast() {
  const { feedback, dismissFeedback } = useExpenses();
  if (!feedback) return null;

  const isError = feedback.tone === "danger";
  const isInfo = feedback.tone === "info";

  return (
    <div
      className={cn(
        "fixed top-20 right-4 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm",
        isError
          ? "bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]"
          : isInfo
            ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]"
            : "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
      )}
      role="status"
      aria-live="polite"
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      ) : isInfo ? (
        <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      )}
      <span className="flex-1 font-medium">{feedback.message}</span>
      <button
        type="button"
        onClick={dismissFeedback}
        className="text-current opacity-70 hover:opacity-100 cursor-pointer"
        aria-label="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function AppShell({ children }) {
  return (
    <AuthProvider>
      <ExpenseDataProvider>
        <QuickAddProvider>
          <AssistantDrawerProvider>
            <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
            <Suspense
              fallback={
                <aside className="hidden lg:flex lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#E2E8F0] z-30" />
              }
            >
              <Sidebar />
            </Suspense>
            <div className="lg:pl-64 flex flex-col min-h-screen">
              <Suspense
                fallback={
                  <header className="sticky top-0 z-20 bg-[#F8FAFC]/90 border-b border-[#E2E8F0] h-16" />
                }
              >
                <TopBar />
              </Suspense>
              <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-28 lg:pb-8">
                {children}
              </main>
            </div>
            <Suspense fallback={null}>
              <MobileBottomNav />
            </Suspense>
            <FeedbackToast />
            <PwaManager />
            <QuickAddModal />
            </div>
          </AssistantDrawerProvider>
        </QuickAddProvider>
      </ExpenseDataProvider>
    </AuthProvider>
  );
}
