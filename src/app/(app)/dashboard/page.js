import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard/DashboardView";

export const metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse"
              />
            ))}
          </div>
        </div>
      }
    >
      <DashboardView />
    </Suspense>
  );
}
