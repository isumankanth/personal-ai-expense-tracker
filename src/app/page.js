import Link from "next/link";
import {
  IndianRupee,
  Mic,
  MessageSquareText,
  ShieldCheck,
  WifiOff,
  ArrowRight,
  BarChart3,
} from "lucide-react";

const SAMPLE_PHRASES = [
  {
    lang: "English",
    text: "I spent 50 rupees on tea.",
    parsed: "₹50 • Tea • Food & Drinks",
  },
  {
    lang: "Tamil",
    text: "இன்று மதியம் சாப்பாட்டுக்கு 150 ரூபாய் செலவு செய்தேன்.",
    parsed: "₹150 • Lunch • Food & Drinks",
  },
  {
    lang: "UPI / Quick",
    text: "Paid 250 through UPI for medicine.",
    parsed: "₹250 • Medicine • Health • UPI",
  },
];

const HIGHLIGHTS = [
  {
    icon: Mic,
    title: "Tamil & English Voice",
    description:
      "Speak naturally in ta-IN or en-IN. Review the transcription before saving.",
  },
  {
    icon: MessageSquareText,
    title: "Zero Spreadsheet Friction",
    description:
      "Type a quick sentence or speak after paying. Confirm details in one tap.",
  },
  {
    icon: WifiOff,
    title: "Local-First & Offline Ready",
    description:
      "Designed for IndexedDB persistence and safe background sync to Supabase.",
  },
  {
    icon: BarChart3,
    title: "INR Analytics & Budgets",
    description:
      "Track daily, weekly, and monthly spending in ₹ with Asia/Kolkata accuracy.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <header className="border-b border-[#E2E8F0] bg-white/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center">
              <IndianRupee className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-bold text-base tracking-tight">
              Personal AI Expense Tracker
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#2563EB]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Mobile-first Personal Finance Companion • INR (₹)
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-tight">
              Spend money. Speak naturally.{" "}
              <span className="text-[#2563EB]">Automatically record it.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#64748B] max-w-2xl leading-relaxed">
              Skip spreadsheets and tedious forms. Record daily expenses in
              Tamil or English using natural voice or text, verify the parsed
              details, and track your monthly spending in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors shadow-xs"
              >
                Go to Dashboard
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-medium hover:bg-[#F8FAFC] transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Natural Input Examples
              </p>
              <div className="space-y-3">
                {SAMPLE_PHRASES.map((item) => (
                  <div
                    key={item.text}
                    className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5"
                  >
                    <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB]">
                      {item.lang}
                    </span>
                    <p className="text-sm font-medium text-[#0F172A]">
                      &ldquo;{item.text}&rdquo;
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Confirmation preview: {item.parsed}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-2.5"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
