"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  Trash2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  LogIn,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { askReportAssistant } from "@/services/ai-service";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

const SUGGESTED_QUESTIONS = [
  "Summarize my spending this month",
  "Compare this month with last month",
  "What is my highest spending category?",
  "How is my monthly budget looking?",
  "இந்த மாதம் அதிகம் எதற்கு செலவு செய்தேன்?",
];

export function ReportAssistantChat({ compact = false }) {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendQuestion = async (questionText) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    if (!user) {
      setError("Please sign in so the assistant can securely read your cloud records.");
      return;
    }

    if (!isOnline) {
      setError("You are offline. Connect to the internet to ask the Gemini AI assistant.");
      return;
    }

    setError("");
    const userMessage = { role: "user", text: trimmed };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const response = await askReportAssistant({
        question: trimmed,
        history: messages.slice(-10),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: response.answer,
          model: response.model,
        },
      ]);
    } catch (err) {
      setError(err?.message || "Unable to get a response from Gemini assistant.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await sendQuestion(input);
  };

  return (
    <Card className={cn("flex flex-col", compact && "border-0 shadow-none")}>
      <CardHeader className={cn("flex-wrap", compact && "px-0 pt-0")}>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              AI Spending Assistant
            </CardTitle>
            <Badge tone="primary">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              Read-only • Gemini
            </Badge>
          </div>
          <CardDescription>
            Ask questions about your expenses, monthly comparisons, categories, and budgets in English or Tamil
          </CardDescription>
        </div>

        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMessages([]);
              setError("");
            }}
            disabled={loading}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </Button>
        )}
      </CardHeader>

      <CardContent className={cn("space-y-3 flex-1 flex flex-col", compact && "px-0 pb-0")}>
        {!user && (
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E40AF]">
            <span>Sign in to query your saved expenses, reports, and budgets.</span>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-semibold underline shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign in
            </Link>
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>AI assistant requires an active internet connection.</span>
          </div>
        )}

        {error && (
          <div
            className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div
          ref={scrollRef}
          className={cn(
            "rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3 overflow-y-auto",
            compact ? "h-80" : "min-h-[200px] max-h-[360px]"
          )}
        >
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Try asking a question about your spending data:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => sendQuestion(q)}
                    className="text-left text-xs px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap",
                    msg.role === "user"
                      ? "bg-[#2563EB] text-white rounded-br-sm"
                      : "bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm"
                  )}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-[#64748B]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" aria-hidden="true" />
                <span>Summarizing your financial records...</span>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Ask AI assistant about your spending"
            placeholder="Ask about your spending, categories, last month, or budgets..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            className="flex-1 h-10 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8]"
          />
          <Button
            type="submit"
            size="md"
            disabled={loading || !input.trim()}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ask</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
