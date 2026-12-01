import { cn } from "@/lib/utils/cn";

export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={cn(
        "bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = "" }) {
  return (
    <div className={cn("px-5 pt-5 pb-3 flex items-center justify-between gap-3", className)}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = "" }) {
  return (
    <h2 className={cn("text-base font-semibold text-[#0F172A] tracking-tight", className)}>
      {children}
    </h2>
  );
}

export function CardDescription({ children, className = "" }) {
  return (
    <p className={cn("text-xs sm:text-sm text-[#64748B]", className)}>
      {children}
    </p>
  );
}

export function CardContent({ children, className = "" }) {
  return <div className={cn("px-5 pb-5", className)}>{children}</div>;
}
