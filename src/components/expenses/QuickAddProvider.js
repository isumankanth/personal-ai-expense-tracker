"use client";

import { createContext, useContext, useState, useCallback } from "react";

const QuickAddContext = createContext(null);

export function QuickAddProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialMode, setInitialMode] = useState("text");

  const openQuickAdd = useCallback((mode = "text") => {
    setInitialMode(mode);
    setIsOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <QuickAddContext.Provider
      value={{
        isOpen,
        initialMode,
        openQuickAdd,
        closeQuickAdd,
      }}
    >
      {children}
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd() {
  const context = useContext(QuickAddContext);
  if (!context) {
    throw new Error("useQuickAdd must be used within a QuickAddProvider");
  }
  return context;
}
