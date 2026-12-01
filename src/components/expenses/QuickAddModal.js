"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import {
  Mic,
  Square,
  MessageSquareText,
  FileEdit,
  X,
  Sparkles,
  AlertCircle,
  Loader2,
  WifiOff,
} from "lucide-react";
import { useQuickAdd } from "./QuickAddProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useExpenses } from "@/hooks/use-expenses";
import { usePreferences } from "@/hooks/use-preferences";
import { useVoiceRecognition } from "@/hooks/use-voice-recognition";
import { parseNaturalExpense } from "@/services/ai-service";
import { ExpenseConfirmationCard } from "./ExpenseConfirmationCard";
import { Button } from "@/components/ui/Button";
import { PAYMENT_METHODS } from "@/lib/constants/payment-methods";
import { getKolkataDateString, getKolkataTimeString } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const MODES = [
  { id: "voice", label: "Voice", icon: Mic },
  { id: "text", label: "Natural Text", icon: MessageSquareText },
  { id: "manual", label: "Manual", icon: FileEdit },
];

const EXAMPLE_PROMPTS = [
  "I spent 50 rupees on tea.",
  "Paid 250 through UPI for medicine.",
  "இன்று மதியம் சாப்பாட்டுக்கு 150 ரூபாய் செலவு செய்தேன்.",
  "டீ குடிக்க 50 ரூபாய் செலவு செய்தேன்.",
];

function QuickAddModalContent({ initialMode, closeQuickAdd }) {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const { categories, createExpense, showFeedback } = useExpenses();
  const { preferences } = usePreferences();

  const [mode, setMode] = useState(initialMode);
  const [naturalText, setNaturalText] = useState("");
  const [statusMessage, setStatusMessage] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationState, setConfirmationState] = useState(null);

  const voice = useVoiceRecognition(preferences.voiceLanguage || "auto");

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const [manualForm, setManualForm] = useState(() => {
    const now = new Date();
    return {
      amount: "",
      description: "",
      categoryId: "",
      expenseDate: getKolkataDateString(now),
      expenseTime: getKolkataTimeString(now).slice(0, 5),
      paymentMethod: "unknown",
      transactionType: "expense",
      notes: "",
    };
  });

  const selectedCategoryId =
    manualForm.categoryId ||
    preferences.defaultCategoryId ||
    (rootCategories[0]?.id ?? "");

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        voice.cancelListening();
        closeQuickAdd();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeQuickAdd, voice]);

  const runAiParse = async (textToParse, source) => {
    const cleaned = textToParse.trim();
    if (!cleaned) {
      setStatusMessage({
        tone: "danger",
        text: "Please speak or enter what you spent before parsing.",
      });
      return;
    }

    if (!preferences.aiEnabled) {
      setStatusMessage({
        tone: "danger",
        text: "AI parsing is disabled in Settings. Enable AI Parsing in Settings or use Manual entry.",
      });
      return;
    }

    if (!isOnline) {
      setStatusMessage({
        tone: "danger",
        text: "AI parsing requires an internet connection. Please switch to Manual entry while offline.",
      });
      return;
    }

    setStatusMessage(null);
    setParsing(true);
    try {
      const result = await parseNaturalExpense(cleaned);
      if (!result.is_expense || !result.items || result.items.length === 0) {
        setStatusMessage({
          tone: "danger",
          text:
            result.reason ||
            "No expense was detected. Please mention what you bought and the amount.",
        });
        return;
      }

      setConfirmationState({
        items: result.items,
        source,
        originalInput: result.original_input || cleaned,
      });
    } catch (err) {
      setStatusMessage({
        tone: "danger",
        text:
          err?.message ||
          "Unable to parse expense right now. You can edit and save manually.",
      });
    } finally {
      setParsing(false);
    }
  };

  const handleNaturalSubmit = async (e) => {
    e.preventDefault();
    await runAiParse(naturalText, "text");
  };

  const handleVoiceParse = async () => {
    if (voice.isListening) {
      voice.stopListening();
    }
    const combined = `${voice.transcript} ${voice.interimTranscript}`.trim();
    await runAiParse(combined, "voice");
  };

  const handleConfirmSave = async (itemsToSave) => {
    for (const item of itemsToSave) {
      await createExpense(item);
    }
    if (itemsToSave.length > 1) {
      showFeedback(
        "success",
        `Saved ${itemsToSave.length} transactions successfully.`
      );
    }
    voice.reset();
    closeQuickAdd();
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);

    const numericAmount = Number(manualForm.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setStatusMessage({
        tone: "danger",
        text: "Please enter a valid amount greater than ₹0.",
      });
      return;
    }

    if (!manualForm.description.trim()) {
      setStatusMessage({
        tone: "danger",
        text: "Please enter a description for this transaction.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await createExpense({
        amount: numericAmount,
        description: manualForm.description.trim(),
        category_id: selectedCategoryId || null,
        expense_date: manualForm.expenseDate,
        expense_time: manualForm.expenseTime,
        payment_method: manualForm.paymentMethod,
        transaction_type: manualForm.transactionType,
        notes: manualForm.notes.trim() || null,
        input_method: "manual",
      });
      closeQuickAdd();
    } catch (err) {
      setStatusMessage({
        tone: "danger",
        text: err.message || "Failed to save transaction locally.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const liveTranscriptDisplay = voice.interimTranscript
    ? `${voice.transcript ? `${voice.transcript} ` : ""}${voice.interimTranscript}`
    : voice.transcript;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          voice.cancelListening();
          closeQuickAdd();
        }
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <div>
            <h2 id="quick-add-title" className="text-base font-semibold text-[#0F172A]">
              Record Expense
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Speak naturally in Tamil or English, type a note, or enter manually
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              voice.cancelListening();
              closeQuickAdd();
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            aria-label="Close record expense modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!confirmationState && (
          <div className="px-5 pt-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F5F9]" role="tablist">
              {MODES.map((tab) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setMode(tab.id);
                      setStatusMessage(null);
                    }}
                    className={cn(
                      "flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-white text-[#0F172A] shadow-2xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    )}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {!isOnline && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                You are offline. Manual entries save locally to IndexedDB and sync
                automatically when reconnected.
              </span>
            </div>
          )}

          {isOnline && !user && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E40AF]">
              <span>
                Entries save locally now. Sign in anytime to sync them to Supabase.
              </span>
              <Link
                href="/login"
                onClick={closeQuickAdd}
                className="font-semibold underline shrink-0"
              >
                Sign in
              </Link>
            </div>
          )}

          {statusMessage && (
            <div
              className="flex items-start gap-2.5 p-3 rounded-xl border bg-[#FEF2F2] border-[#FECACA] text-xs sm:text-sm text-[#DC2626]"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          {confirmationState ? (
            <ExpenseConfirmationCard
              items={confirmationState.items}
              categories={categories}
              inputSource={confirmationState.source}
              originalInput={confirmationState.originalInput}
              onConfirmSave={handleConfirmSave}
              onBack={() => setConfirmationState(null)}
              onCancel={() => {
                setConfirmationState(null);
                voice.reset();
                closeQuickAdd();
              }}
            />
          ) : (
            <>
              {mode === "voice" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="voice-language-select"
                      className="text-xs font-medium text-[#64748B]"
                    >
                      Speech Language
                    </label>
                    <select
                      id="voice-language-select"
                      value={voice.language}
                      onChange={(e) => voice.setLanguage(e.target.value)}
                      disabled={voice.isListening}
                      className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs sm:text-sm text-[#0F172A]"
                    >
                      <option value="auto">
                        Automatic ({voice.effectiveLang})
                      </option>
                      <option value="en-IN">English (India - en-IN)</option>
                      <option value="ta-IN">Tamil (India - ta-IN)</option>
                    </select>
                  </div>

                  {voice.error && (
                    <div
                      className="flex items-start gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]"
                      role="alert"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{voice.error}</span>
                    </div>
                  )}

                  <div className="flex flex-col items-center justify-center py-6 px-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-center space-y-3">
                    {!voice.supported ? (
                      <>
                        <p className="text-sm font-medium text-[#0F172A]">
                          Voice recognition unavailable in this browser
                        </p>
                        <p className="text-xs text-[#64748B] max-w-xs">
                          Type your expense in the box below or switch to Natural Text / Manual entry.
                        </p>
                      </>
                    ) : voice.isListening ? (
                      <>
                        <button
                          type="button"
                          onClick={voice.stopListening}
                          className="w-16 h-16 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center shadow-md animate-pulse cursor-pointer"
                          aria-label="Stop voice recording"
                        >
                          <Square className="w-6 h-6 fill-current" />
                        </button>
                        <p className="text-sm font-semibold text-[#DC2626]">
                          Listening ({voice.effectiveLang})...
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={voice.stopListening}
                          >
                            Stop
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={voice.cancelListening}
                          >
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => voice.startListening()}
                          className="w-16 h-16 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer"
                          aria-label="Start voice expense recording"
                        >
                          <Mic className="w-7 h-7" />
                        </button>
                        <p className="text-sm font-medium text-[#0F172A]">
                          Tap microphone to speak
                        </p>
                        <p className="text-xs text-[#64748B] max-w-xs">
                          &ldquo;I spent 50 rupees on tea&rdquo; or &ldquo;இன்று மதியம் சாப்பாட்டுக்கு 150 ரூபாய் செலவு செய்தேன்&rdquo;
                        </p>
                      </>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="voice-transcript-box"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Transcription (editable before AI parsing)
                    </label>
                    <textarea
                      id="voice-transcript-box"
                      rows={3}
                      value={liveTranscriptDisplay}
                      onChange={(e) => voice.setTranscript(e.target.value)}
                      placeholder="Recognized speech appears here, or type manually as fallback..."
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={voice.cancelListening}
                      disabled={parsing}
                    >
                      Clear
                    </Button>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          voice.cancelListening();
                          closeQuickAdd();
                        }}
                        disabled={parsing}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleVoiceParse}
                        disabled={parsing || !liveTranscriptDisplay.trim()}
                      >
                        {parsing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Parsing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                            Extract Expense
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {mode === "text" && (
                <form onSubmit={handleNaturalSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="natural-expense-input"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Describe your expense
                    </label>
                    <textarea
                      id="natural-expense-input"
                      rows={3}
                      value={naturalText}
                      onChange={(e) => setNaturalText(e.target.value)}
                      placeholder="Tell me what you spent..."
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#64748B] mb-2">
                      Try an example:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {EXAMPLE_PROMPTS.map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setNaturalText(sample)}
                          className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("manual");
                        setStatusMessage(null);
                      }}
                      className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Manual Form
                    </button>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        onClick={closeQuickAdd}
                        disabled={parsing}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={parsing}>
                        {parsing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Parsing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                            Parse Expense
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </form>
              )}

              {mode === "manual" && (
                <form onSubmit={handleManualSubmit} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="manual-amount"
                        className="block text-xs font-medium text-[#0F172A] mb-1"
                      >
                        Amount (₹) *
                      </label>
                      <input
                        id="manual-amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        inputMode="decimal"
                        placeholder="0.00"
                        value={manualForm.amount}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            amount: e.target.value,
                          }))
                        }
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm text-[#0F172A] tabular-nums bg-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="manual-type"
                        className="block text-xs font-medium text-[#0F172A] mb-1"
                      >
                        Type
                      </label>
                      <select
                        id="manual-type"
                        value={manualForm.transactionType}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            transactionType: e.target.value,
                          }))
                        }
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A]"
                      >
                        <option value="expense">Expense</option>
                        <option value="refund">Refund</option>
                        <option value="income">Income</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="manual-description"
                      className="block text-xs font-medium text-[#0F172A] mb-1"
                    >
                      Description *
                    </label>
                    <input
                      id="manual-description"
                      type="text"
                      required
                      placeholder="e.g., Tea, Groceries, Petrol"
                      value={manualForm.description}
                      onChange={(e) =>
                        setManualForm((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm text-[#0F172A] bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="manual-category"
                      className="block text-xs font-medium text-[#0F172A] mb-1"
                    >
                      Category
                    </label>
                    <select
                      id="manual-category"
                      value={selectedCategoryId}
                      onChange={(e) =>
                        setManualForm((prev) => ({
                          ...prev,
                          categoryId: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A]"
                    >
                      {rootCategories.map((parent) => {
                        const children = categories.filter(
                          (c) => c.parent_id === parent.id
                        );
                        if (children.length === 0) {
                          return (
                            <option key={parent.id} value={parent.id}>
                              {parent.name}
                            </option>
                          );
                        }
                        return (
                          <optgroup key={parent.id} label={parent.name}>
                            <option value={parent.id}>
                              {parent.name} (General)
                            </option>
                            {children.map((sub) => (
                              <option key={sub.id} value={sub.id}>
                                {parent.name} → {sub.name}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="manual-date"
                        className="block text-xs font-medium text-[#0F172A] mb-1"
                      >
                        Date
                      </label>
                      <input
                        id="manual-date"
                        type="date"
                        required
                        value={manualForm.expenseDate}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            expenseDate: e.target.value,
                          }))
                        }
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 text-sm text-[#0F172A] bg-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="manual-time"
                        className="block text-xs font-medium text-[#0F172A] mb-1"
                      >
                        Time
                      </label>
                      <input
                        id="manual-time"
                        type="time"
                        required
                        value={manualForm.expenseTime}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            expenseTime: e.target.value,
                          }))
                        }
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] px-2.5 text-sm text-[#0F172A] bg-white"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label
                        htmlFor="manual-payment"
                        className="block text-xs font-medium text-[#0F172A] mb-1"
                      >
                        Payment Method
                      </label>
                      <select
                        id="manual-payment"
                        value={manualForm.paymentMethod}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            paymentMethod: e.target.value,
                          }))
                        }
                        className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm text-[#0F172A]"
                      >
                        {PAYMENT_METHODS.map((pm) => (
                          <option key={pm.value} value={pm.value}>
                            {pm.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="manual-notes"
                      className="block text-xs font-medium text-[#0F172A] mb-1"
                    >
                      Notes (optional)
                    </label>
                    <input
                      id="manual-notes"
                      type="text"
                      placeholder="Additional details..."
                      value={manualForm.notes}
                      onChange={(e) =>
                        setManualForm((prev) => ({
                          ...prev,
                          notes: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm text-[#0F172A] bg-white"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      variant="secondary"
                      onClick={closeQuickAdd}
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={submitting}>
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          Saving...
                        </>
                      ) : isOnline && user ? (
                        "Save & Sync"
                      ) : (
                        "Save Locally"
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function QuickAddModal() {
  const { isOpen, initialMode, closeQuickAdd } = useQuickAdd();
  if (!isOpen) return null;
  return (
    <QuickAddModalContent
      key={initialMode}
      initialMode={initialMode}
      closeQuickAdd={closeQuickAdd}
    />
  );
}
