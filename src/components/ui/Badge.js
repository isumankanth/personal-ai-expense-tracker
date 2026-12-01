import { cn } from "@/lib/utils/cn";

const TONE_CLASSES = {
  neutral: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  primary: "bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]",
  success: "bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]",
  danger: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
  warning: "bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]",
};

export function Badge({ children, tone = "neutral", className = "" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border",
        TONE_CLASSES[tone] || TONE_CLASSES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
