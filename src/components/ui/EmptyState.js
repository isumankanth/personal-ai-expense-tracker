import { cn } from "@/lib/utils/cn";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-10 px-4 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/70",
        className
      )}
    >
      {Icon && (
        <div className="w-11 h-11 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#64748B] mb-3 shadow-2xs">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
      {description && (
        <p className="mt-1 text-xs sm:text-sm text-[#64748B] max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
