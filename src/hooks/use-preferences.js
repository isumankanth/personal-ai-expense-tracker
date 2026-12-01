"use client";

import { useCallback, useEffect, useState } from "react";

const PREFS_KEY = "expense_ai_preferences_v1";

export const DEFAULT_PREFERENCES = {
  currency: "INR",
  timezone: "Asia/Kolkata",
  language: "en-IN",
  defaultCategoryId: "",
  dateFormat: "dd MMM yyyy",
  numberFormat: "en-IN",
  voiceLanguage: "auto",
  aiEnabled: true,
  theme: "system",
};

export function applyThemePreference(theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  const isDark = theme === "dark" || (theme === "system" && prefersDark);
  root.classList.toggle("dark", isDark);
  root.dataset.theme = isDark ? "dark" : "light";
}

export function usePreferences() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = { ...DEFAULT_PREFERENCES, ...parsed };
          setPreferences(merged);
          applyThemePreference(merged.theme);
          return;
        }
      } catch {
        // Ignore invalid preferences cache
      }
      applyThemePreference(DEFAULT_PREFERENCES.theme);
    });

    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback((patch) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      if (typeof window !== "undefined") {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      }
      if (patch.theme) {
        applyThemePreference(patch.theme);
      }
      return next;
    });
  }, []);

  return { preferences, updatePreferences };
}
