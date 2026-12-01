"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Mic } from "lucide-react";
import { MOBILE_NAV_ITEMS } from "@/lib/constants/navigation";
import { NavIcon } from "@/components/ui/NavIcon";
import { useQuickAdd } from "@/components/expenses/QuickAddProvider";
import { cn } from "@/lib/utils/cn";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { openQuickAdd } = useQuickAdd();

  return (
    <>
      {/* Persistent Quick Add Expense action on mobile */}
      <div className="lg:hidden fixed right-4 bottom-20 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => openQuickAdd("voice")}
          className="h-11 w-11 rounded-full bg-white text-[#2563EB] border border-[#BFDBFE] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          aria-label="Record voice expense"
          title="Speak expense"
        >
          <Mic className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => openQuickAdd("text")}
          className="h-12 px-4 rounded-full bg-[#2563EB] text-white shadow-lg flex items-center gap-1.5 text-sm font-semibold active:scale-95 transition-transform cursor-pointer"
          aria-label="Quick add expense"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {MOBILE_NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  isActive
                    ? "text-[#2563EB]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <NavIcon
                  name={item.icon}
                  className={cn("w-5 h-5", isActive ? "text-[#2563EB]" : "text-[#64748B]")}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
