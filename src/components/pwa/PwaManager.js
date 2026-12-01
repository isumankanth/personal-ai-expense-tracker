"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePreferences } from "@/hooks/use-preferences";

export function PwaManager() {
  // Ensures saved appearance theme (light/dark/system) initializes across all app routes
  usePreferences();

  const [installPrompt, setInstallPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          if (registration.waiting) {
            setUpdateWaiting(registration.waiting);
          }
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setUpdateWaiting(installing);
              }
            });
          });
        })
        .catch(() => {
          // Ignore SW registration issues in unsupported environments
        });
    }

    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const onAppInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  const handleApplyUpdate = () => {
    if (!updateWaiting) return;
    updateWaiting.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  };

  if (updateWaiting) {
    return (
      <div className="fixed bottom-20 lg:bottom-4 left-4 z-40 max-w-xs bg-white border border-[#BFDBFE] rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3">
        <div className="text-xs">
          <p className="font-semibold text-[#0F172A]">App update ready</p>
          <p className="text-[#64748B]">Reload to apply the latest version.</p>
        </div>
        <Button size="sm" onClick={handleApplyUpdate}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Reload
        </Button>
      </div>
    );
  }

  if (!installPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-40 max-w-xs bg-white border border-[#E2E8F0] rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-2.5">
      <div className="text-xs">
        <p className="font-semibold text-[#0F172A]">Install Expense AI</p>
        <p className="text-[#64748B]">Add to home screen for instant access</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button size="sm" onClick={handleInstall}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Install
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="w-7 h-7 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
          aria-label="Dismiss install prompt"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
