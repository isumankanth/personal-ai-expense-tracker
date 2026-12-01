import { cn } from "@/lib/utils/cn";

const VARIANT_CLASSES = {
  primary:
    "bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF] shadow-xs",
  secondary:
    "bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F8FAFC] active:bg-[#F1F5F9]",
  ghost: "bg-transparent text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]",
  danger:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] shadow-xs",
  soft: "bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE]",
};

const SIZE_CLASSES = {
  sm: "h-8 px-3 text-xs font-medium rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm font-medium rounded-xl gap-2",
  lg: "h-11 px-5 text-sm font-semibold rounded-xl gap-2",
  icon: "h-10 w-10 rounded-xl justify-center",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
