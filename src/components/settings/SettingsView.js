"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LogOut,
  LogIn,
  Download,
  Upload,
  Trash2,
  Sun,
  Moon,
  Monitor,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useExpenses } from "@/hooks/use-expenses";
import { usePreferences } from "@/hooks/use-preferences";
import { getLocalDb } from "@/lib/db/indexeddb";
import {
  filterExpensesForExport,
  generateExpensesCsv,
  parseAndValidateImportCsv,
  validateBackupPayload,
} from "@/lib/utils/export-import";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function SettingsView() {
  const { user, loading, isConfigured, signOut } = useAuth();
  const { expenses, categories, createExpense, refresh, showFeedback } =
    useExpenses();
  const { preferences, updatePreferences } = usePreferences();

  const [displayName, setDisplayName] = useState(
    () => user?.user_metadata?.display_name || ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [exportRange, setExportRange] = useState("all");
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");

  const [csvPreview, setCsvPreview] = useState(null);
  const [importing, setImporting] = useState(false);

  const [jsonBackupPreview, setJsonBackupPreview] = useState(null);
  const [restoring, setRestoring] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [clearingData, setClearingData] = useState(false);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parent_id),
    [categories]
  );

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          currency: preferences.currency,
          timezone: preferences.timezone,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save profile.");
      }
      showFeedback("success", "Profile updated.");
    } catch (err) {
      showFeedback("danger", err.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportCsv = () => {
    const rows = filterExpensesForExport(expenses, {
      range: exportRange,
      from: exportFrom,
      to: exportTo,
    });
    if (rows.length === 0) {
      showFeedback("info", "No transactions found for the selected export range.");
      return;
    }
    const csv = generateExpensesCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `personal-expenses-${exportRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showFeedback("success", `Exported ${rows.length} expenses to CSV.`);
  };

  const handleDownloadJsonBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      version: 1,
      expenses: expenses.filter((tx) => !tx.deleted_at),
      categories,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expense-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showFeedback("success", "JSON backup downloaded (credentials excluded).");
  };

  const handleCsvFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = parseAndValidateImportCsv(text, categories);
    setCsvPreview({ fileName: file.name, ...result });
    e.target.value = "";
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview || csvPreview.validRows.length === 0) return;
    setImporting(true);
    try {
      for (const row of csvPreview.validRows) {
        await createExpense(row);
      }
      showFeedback("success", `Imported ${csvPreview.validRows.length} transactions.`);
      setCsvPreview(null);
    } catch (err) {
      showFeedback("danger", err.message || "Failed to import CSV rows.");
    } finally {
      setImporting(false);
    }
  };

  const handleJsonFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const result = validateBackupPayload(parsed);
      if (!result.valid) {
        showFeedback("danger", result.error);
      } else {
        setJsonBackupPreview({
          fileName: file.name,
          expenses: result.expenses,
        });
      }
    } catch {
      showFeedback("danger", "Selected file is not valid JSON.");
    }
    e.target.value = "";
  };

  const handleConfirmJsonRestore = async () => {
    if (!jsonBackupPreview || jsonBackupPreview.expenses.length === 0) return;
    setRestoring(true);
    try {
      for (const item of jsonBackupPreview.expenses) {
        await createExpense(item);
      }
      showFeedback(
        "success",
        `Restored ${jsonBackupPreview.expenses.length} transactions from backup.`
      );
      setJsonBackupPreview(null);
    } catch (err) {
      showFeedback("danger", err.message || "Restore failed.");
    } finally {
      setRestoring(false);
    }
  };

  const handleDeleteAllData = async () => {
    if (deleteText !== "DELETE") return;
    setClearingData(true);
    try {
      if (user) {
        const res = await fetch("/api/profile", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "DELETE_ALL_DATA" }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to delete cloud records.");
        }
      }

      const db = getLocalDb();
      if (db) {
        await Promise.all([
          db.expenses.clear(),
          db.categories.clear(),
          db.sync_queue.clear(),
        ]);
      }

      await refresh();
      setShowDeleteConfirm(false);
      setDeleteText("");
      showFeedback("success", "All personal expense data has been deleted.");
    } catch (err) {
      showFeedback("danger", err.message || "Failed to clear data.");
    } finally {
      setClearingData(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Account &amp; Profile</CardTitle>
            <CardDescription>
              Supabase authentication and personal profile preferences
            </CardDescription>
          </div>
          <Badge tone={user ? "success" : "neutral"}>
            {loading ? "Checking..." : user ? "Signed in" : "Local-first"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {user ? (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-medium text-[#0F172A] mb-1"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-medium text-[#0F172A] mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    disabled
                    value={user.email || ""}
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-[#F8FAFC] text-[#64748B]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="submit" size="sm" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save Profile"}
                </Button>
                <Button variant="secondary" size="sm" onClick={signOut}>
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0F172A]">
                  {isConfigured
                    ? "Sign in to sync your expenses"
                    : "Supabase environment variables not configured"}
                </p>
                <p className="text-xs text-[#64748B]">
                  Authenticate with Supabase to enable cloud persistence and cross-device sync.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center h-9 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A]"
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Regional &amp; Category Preferences</CardTitle>
              <CardDescription>
                INR formatting, Asia/Kolkata timezone, and default category
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">
                  Default Currency
                </label>
                <input
                  type="text"
                  disabled
                  value="INR (₹)"
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#64748B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">
                  Timezone
                </label>
                <input
                  type="text"
                  disabled
                  value="Asia/Kolkata"
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#64748B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pref-language"
                  className="block text-xs font-medium text-[#0F172A] mb-1"
                >
                  Preferred Language
                </label>
                <select
                  id="pref-language"
                  value={preferences.language}
                  onChange={(e) => updatePreferences({ language: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm"
                >
                  <option value="en-IN">English (India)</option>
                  <option value="ta-IN">Tamil (தமிழ்)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="pref-default-category"
                  className="block text-xs font-medium text-[#0F172A] mb-1"
                >
                  Default Expense Category
                </label>
                <select
                  id="pref-default-category"
                  value={preferences.defaultCategoryId}
                  onChange={(e) =>
                    updatePreferences({ defaultCategoryId: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm"
                >
                  <option value="">Auto-detect / First category</option>
                  {rootCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Voice, AI &amp; Appearance</CardTitle>
              <CardDescription>
                Configure speech recognition, Groq AI parsing, and theme
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pref-voice-lang"
                  className="block text-xs font-medium text-[#0F172A] mb-1"
                >
                  Default Voice Language
                </label>
                <select
                  id="pref-voice-lang"
                  value={preferences.voiceLanguage}
                  onChange={(e) =>
                    updatePreferences({ voiceLanguage: e.target.value })
                  }
                  className="w-full h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-sm"
                >
                  <option value="auto">Automatic</option>
                  <option value="en-IN">English (en-IN)</option>
                  <option value="ta-IN">Tamil (ta-IN)</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex items-center justify-between w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] cursor-pointer">
                  <span>AI Parsing Enabled</span>
                  <input
                    type="checkbox"
                    checked={preferences.aiEnabled}
                    onChange={(e) =>
                      updatePreferences({ aiEnabled: e.target.checked })
                    }
                    className="accent-[#2563EB] w-4 h-4"
                  />
                </label>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Appearance Theme
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "System", icon: Monitor },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = preferences.theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePreferences({ theme: opt.id })}
                      className={`h-9 rounded-lg border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
                        active
                          ? "bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]"
                          : "bg-white border-[#E2E8F0] text-[#64748B]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Data Export, Import &amp; Backup</CardTitle>
            <CardDescription>
              Export CSV reports, import CSV with validation preview, or restore JSON backups
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-xs font-semibold text-[#0F172A]">Export Expenses (CSV)</p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="CSV export date range"
                value={exportRange}
                onChange={(e) => setExportRange(e.target.value)}
                className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:text-sm"
              >
                <option value="all">All records</option>
                <option value="current_month">Current month</option>
                <option value="previous_month">Previous month</option>
                <option value="custom">Custom date range</option>
              </select>

              {exportRange === "custom" && (
                <>
                  <input
                    type="date"
                    value={exportFrom}
                    onChange={(e) => setExportFrom(e.target.value)}
                    className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                  />
                  <input
                    type="date"
                    value={exportTo}
                    onChange={(e) => setExportTo(e.target.value)}
                    className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                  />
                </>
              )}

              <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={handleDownloadJsonBackup}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download JSON Backup
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Import CSV (with validation preview)
              </p>
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Choose CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileSelect}
                  className="sr-only"
                />
              </label>

              {csvPreview && (
                <div className="mt-2 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    {csvPreview.fileName}: {csvPreview.validRows.length} valid,{" "}
                    {csvPreview.invalidRows.length} invalid
                  </p>
                  {csvPreview.invalidRows.slice(0, 3).map((err) => (
                    <p key={err.rowNumber} className="text-[#DC2626]">
                      Row {err.rowNumber}: {err.error}
                    </p>
                  ))}
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handleConfirmCsvImport}
                      disabled={importing || csvPreview.validRows.length === 0}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {importing ? "Importing..." : `Import ${csvPreview.validRows.length}`}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCsvPreview(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Restore JSON Backup
              </p>
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Choose JSON backup
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonFileSelect}
                  className="sr-only"
                />
              </label>

              {jsonBackupPreview && (
                <div className="mt-2 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    {jsonBackupPreview.fileName}: {jsonBackupPreview.expenses.length}{" "}
                    transactions ready to restore
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handleConfirmJsonRestore}
                      disabled={restoring || jsonBackupPreview.expenses.length === 0}
                    >
                      {restoring ? "Restoring..." : "Restore Backup"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setJsonBackupPreview(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-[#DC2626]">
                Delete All Personal Data
              </p>
              <p className="text-xs text-[#991B1B]">
                Permanently remove all local IndexedDB and cloud transactions and budgets.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowDeleteConfirm(true)}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete All Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <Card className="w-full max-w-md p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              <h2 className="text-base font-semibold">Confirm Permanent Deletion</h2>
            </div>
            <p className="text-xs sm:text-sm text-[#64748B]">
              Type <strong>DELETE</strong> below to confirm deleting all your personal
              transactions and budgets.
            </p>
            <input
              type="text"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm bg-white"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteText("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteAllData}
                disabled={deleteText !== "DELETE" || clearingData}
              >
                {clearingData ? "Deleting..." : "Confirm Delete All"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
