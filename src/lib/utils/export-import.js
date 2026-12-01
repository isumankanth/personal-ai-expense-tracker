import { PAYMENT_METHODS } from "../constants/payment-methods.js";
import { getKolkataDateString } from "./format.js";

const CSV_HEADERS = [
  "Transaction ID",
  "Date",
  "Time",
  "Description",
  "Amount",
  "Currency",
  "Category",
  "Payment method",
  "Transaction type",
  "Input source",
  "Notes",
];

const VALID_PAYMENTS = new Set(PAYMENT_METHODS.map((pm) => pm.value));
const VALID_TYPES = new Set(["expense", "refund", "income"]);
const VALID_INPUTS = new Set(["voice", "text", "manual"]);

function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  // Mitigate spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function filterExpensesForExport(expenses = [], options = {}) {
  const active = expenses.filter((tx) => !tx.deleted_at);
  const range = options.range || "all";
  const todayStr = options.referenceDateStr || getKolkataDateString(new Date());
  const [y, m] = todayStr.split("-").map(Number);

  if (range === "current_month") {
    const prefix = `${y}-${String(m).padStart(2, "0")}`;
    return active.filter((tx) => (tx.expense_date || "").startsWith(prefix));
  }

  if (range === "previous_month") {
    const prevDate = new Date(Date.UTC(y, m - 2, 1));
    const prefix = `${prevDate.getUTCFullYear()}-${String(
      prevDate.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    return active.filter((tx) => (tx.expense_date || "").startsWith(prefix));
  }

  if (range === "custom" && options.from && options.to) {
    const start = options.from <= options.to ? options.from : options.to;
    const end = options.from <= options.to ? options.to : options.from;
    return active.filter(
      (tx) => tx.expense_date >= start && tx.expense_date <= end
    );
  }

  return active;
}

/**
 * Generates RFC-4180 CSV content using the required Section 17 column order.
 */
export function generateExpensesCsv(expenses = []) {
  const lines = [CSV_HEADERS.join(",")];

  for (const tx of expenses) {
    const row = [
      tx.id || "",
      tx.expense_date || "",
      tx.expense_time || "",
      tx.description || "",
      Number(tx.amount || 0).toFixed(2),
      tx.currency || "INR",
      tx.category_name || tx.category_short_name || "Family & Others",
      tx.payment_method || "unknown",
      tx.transaction_type || "expense",
      tx.input_method || "manual",
      tx.notes || "",
    ].map(sanitizeCsvCell);

    lines.push(row.join(","));
  }

  return lines.join("\r\n");
}

/**
 * Parses a single CSV line handling quoted values and escaped double quotes.
 */
function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

/**
 * Parses and validates CSV text for import preview before saving.
 */
export function parseAndValidateImportCsv(csvText, categories = []) {
  const lines = String(csvText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      validRows: [],
      invalidRows: [{ rowNumber: 1, error: "CSV must include a header row and at least one transaction row." }],
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = {
    date: headers.findIndex((h) => h === "date" || h === "expense_date"),
    time: headers.findIndex((h) => h === "time" || h === "expense_time"),
    description: headers.findIndex((h) => h === "description"),
    amount: headers.findIndex((h) => h === "amount"),
    category: headers.findIndex((h) => h === "category"),
    payment: headers.findIndex((h) => h.includes("payment")),
    type: headers.findIndex((h) => h.includes("type")),
    source: headers.findIndex((h) => h.includes("source") || h.includes("input")),
    notes: headers.findIndex((h) => h === "notes"),
  };

  if (idx.description === -1 || idx.amount === -1 || idx.date === -1) {
    return {
      validRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          error: "CSV header must include at least Date, Description, and Amount columns.",
        },
      ],
    };
  }

  const catByLower = new Map(
    categories.map((c) => [c.name.trim().toLowerCase(), c.id])
  );

  const validRows = [];
  const invalidRows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const dateVal = (cols[idx.date] || "").trim();
    const timeValRaw = idx.time >= 0 ? (cols[idx.time] || "").trim() : "12:00:00";
    const descVal = (cols[idx.description] || "").trim();
    const amountNum = Number((cols[idx.amount] || "").trim());

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      invalidRows.push({ rowNumber: i + 1, error: `Invalid date "${dateVal}" (expected YYYY-MM-DD).` });
      continue;
    }
    if (!descVal) {
      invalidRows.push({ rowNumber: i + 1, error: "Description is missing." });
      continue;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      invalidRows.push({ rowNumber: i + 1, error: "Amount must be greater than 0." });
      continue;
    }

    const timeVal = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(timeValRaw)
      ? timeValRaw.length === 5
        ? `${timeValRaw}:00`
        : timeValRaw
      : "12:00:00";

    const catRaw = idx.category >= 0 ? (cols[idx.category] || "").trim() : "";
    const catLeaf = catRaw.split("/").pop().trim().toLowerCase();
    const categoryId = catByLower.get(catLeaf) || null;

    const paymentRaw =
      idx.payment >= 0
        ? (cols[idx.payment] || "").trim().toLowerCase().replace(/\s+/g, "_")
        : "unknown";
    const paymentMethod = VALID_PAYMENTS.has(paymentRaw) ? paymentRaw : "unknown";

    const typeRaw =
      idx.type >= 0 ? (cols[idx.type] || "").trim().toLowerCase() : "expense";
    const transactionType = VALID_TYPES.has(typeRaw) ? typeRaw : "expense";

    const sourceRaw =
      idx.source >= 0 ? (cols[idx.source] || "").trim().toLowerCase() : "manual";
    const inputMethod = VALID_INPUTS.has(sourceRaw) ? sourceRaw : "manual";

    const notes = idx.notes >= 0 ? (cols[idx.notes] || "").trim() || null : null;

    validRows.push({
      amount: Math.round(amountNum * 100) / 100,
      description: descVal.slice(0, 300),
      category_id: categoryId,
      category_name: catRaw || "Family & Others",
      expense_date: dateVal,
      expense_time: timeVal,
      payment_method: paymentMethod,
      transaction_type: transactionType,
      input_method: inputMethod,
      notes,
    });
  }

  return { validRows, invalidRows };
}

/**
 * Validates a JSON backup file before restoring records.
 */
export function validateBackupPayload(jsonData) {
  if (!jsonData || typeof jsonData !== "object" || !Array.isArray(jsonData.expenses)) {
    return { valid: false, error: "Invalid backup JSON format. Expected an expenses array." };
  }

  const sanitizedExpenses = [];
  for (const item of jsonData.expenses) {
    if (!item || typeof item !== "object") continue;
    const amt = Number(item.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    if (!item.description || !/^\d{4}-\d{2}-\d{2}$/.test(String(item.expense_date || ""))) {
      continue;
    }
    sanitizedExpenses.push({
      id: typeof item.id === "string" ? item.id : undefined,
      amount: Math.round(amt * 100) / 100,
      description: String(item.description).trim().slice(0, 300),
      category_id: item.category_id || null,
      category_name: item.category_name || "Family & Others",
      expense_date: item.expense_date,
      expense_time: item.expense_time || "12:00:00",
      payment_method: VALID_PAYMENTS.has(item.payment_method)
        ? item.payment_method
        : "unknown",
      transaction_type: VALID_TYPES.has(item.transaction_type)
        ? item.transaction_type
        : "expense",
      input_method: VALID_INPUTS.has(item.input_method)
        ? item.input_method
        : "manual",
      notes: item.notes ? String(item.notes).slice(0, 1000) : null,
    });
  }

  return { valid: true, expenses: sanitizedExpenses };
}
