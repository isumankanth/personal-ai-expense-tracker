"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { X } from "lucide-react";
import { ReportAssistantChat } from "./ReportAssistantChat";

const AssistantContext = createContext(null);

export function AssistantDrawerProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  const openAssistant = useCallback(() => setIsOpen(true), []);
  const closeAssistant = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return (
    <AssistantContext.Provider value={{ isOpen, openAssistant, closeAssistant }}>
      {children}

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/40 backdrop-blur-[1px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="AI Spending Assistant"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAssistant();
          }}
        >
          <div className="w-full sm:max-w-xl bg-white rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl p-5 max-h-[90vh] overflow-y-auto relative">
            <button
              type="button"
              onClick={closeAssistant}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              aria-label="Close AI assistant"
            >
              <X className="w-4 h-4" />
            </button>
            <ReportAssistantChat compact />
          </div>
        </div>
      )}
    </AssistantContext.Provider>
  );
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error("useAssistant must be used within an AssistantDrawerProvider");
  }
  return ctx;
}
