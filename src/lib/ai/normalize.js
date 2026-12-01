import { DEFAULT_CATEGORIES } from "../constants/categories.js";
import { PAYMENT_METHODS } from "../constants/payment-methods.js";
import { getKolkataDateString, getKolkataTimeString } from "../utils/format.js";

const VALID_PAYMENT_METHODS = new Set(PAYMENT_METHODS.map((pm) => pm.value));
const VALID_TYPES = new Set(["expense", "refund", "income"]);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function normalizePaymentMethod(raw) {
  if (typeof raw !== "string") return "unknown";
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["gpay", "google_pay", "phonepe", "paytm", "bhim", "upi"].includes(cleaned)) {
    return "upi";
  }
  if (["debit", "debit_card", "atm_card"].includes(cleaned)) {
    return "debit_card";
  }
  if (["credit", "credit_card"].includes(cleaned)) {
    return "credit_card";
  }
  if (["bank", "neft", "imps", "rtgs", "netbanking", "bank_transfer"].includes(cleaned)) {
    return "bank_transfer";
  }
  if (VALID_PAYMENT_METHODS.has(cleaned)) {
    return cleaned;
  }
  return "unknown";
}

function matchCategoryName(rawCategory, availableCategories = []) {
  const candidates =
    availableCategories.length > 0
      ? availableCategories
      : DEFAULT_CATEGORIES.map((c) => ({ id: c.id, name: c.name, parent_id: null }));

  const target = typeof rawCategory === "string" ? rawCategory.trim().toLowerCase() : "";
  if (!target) {
    const fallback = candidates.find((c) => c.name === "Family & Others") || candidates[0];
    return {
      category_id: fallback?.id || null,
      category: fallback?.name || "Family & Others",
    };
  }

  const exact = candidates.find((c) => c.name.trim().toLowerCase() === target);
  if (exact) {
    return { category_id: exact.id, category: exact.name };
  }

  const partial = candidates.find(
    (c) =>
      c.name.trim().toLowerCase().includes(target) ||
      target.includes(c.name.trim().toLowerCase())
  );
  if (partial) {
    return { category_id: partial.id, category: partial.name };
  }

  const fallback = candidates.find((c) => c.name === "Family & Others") || candidates[0];
  return {
    category_id: fallback?.id || null,
    category: fallback?.name || "Family & Others",
  };
}

/**
 * Normalizes and validates raw structured JSON from Groq into safe confirmation items.
 * Never fabricates missing amounts or payment methods.
 */
export function normalizeAiParseResult(rawJson, options = {}) {
  const referenceDate = options.referenceDate || new Date();
  const currentKolkataDate = options.currentDate || getKolkataDateString(referenceDate);
  const currentKolkataTime = options.currentTime || getKolkataTimeString(referenceDate);
  const originalInput = String(options.originalInput || "").trim();
  const availableCategories = options.categories || [];

  if (!rawJson || typeof rawJson !== "object") {
    return {
      is_expense: false,
      reason: "AI returned an unreadable response. Please edit manually or try again.",
      items: [],
      original_input: originalInput,
    };
  }

  // Support both single-object schema and multi-expense `items` array
  const rawItems = Array.isArray(rawJson.items)
    ? rawJson.items
    : rawJson.is_expense === false
      ? []
      : [rawJson];

  if (rawJson.is_expense === false || rawItems.length === 0) {
    return {
      is_expense: false,
      reason:
        typeof rawJson.reason === "string" && rawJson.reason.trim()
          ? rawJson.reason.trim()
          : "This input does not appear to describe an expense, refund, or income transaction.",
      items: [],
      original_input: originalInput,
    };
  }

  const normalizedItems = rawItems.map((item) => {
    const parsedAmount =
      item.amount !== null && item.amount !== undefined && item.amount !== ""
        ? Number(item.amount)
        : null;
    const validAmount =
      parsedAmount !== null && Number.isFinite(parsedAmount) && parsedAmount > 0
        ? Math.round(parsedAmount * 100) / 100
        : null;

    const description =
      typeof item.description === "string" && item.description.trim()
        ? item.description.trim().slice(0, 300)
        : null;

    const missingFields = [];
    if (validAmount === null) missingFields.push("amount");
    if (!description) missingFields.push("description");

    const resolvedDate =
      typeof item.expense_date === "string" && DATE_REGEX.test(item.expense_date.trim())
        ? item.expense_date.trim()
        : currentKolkataDate;

    const rawTime =
      typeof item.expense_time === "string" ? item.expense_time.trim() : "";
    const resolvedTime = TIME_REGEX.test(rawTime)
      ? rawTime.length === 5
        ? `${rawTime}:00`
        : rawTime
      : currentKolkataTime;

    const timeWasInferredFromEntry = !TIME_REGEX.test(rawTime);

    const paymentMethod = normalizePaymentMethod(item.payment_method);

    const rawType =
      typeof item.transaction_type === "string"
        ? item.transaction_type.trim().toLowerCase()
        : "expense";
    const transactionType = VALID_TYPES.has(rawType) ? rawType : "expense";

    const confidenceNum = Number(item.confidence);
    const confidence = Number.isFinite(confidenceNum)
      ? Math.min(1, Math.max(0, Math.round(confidenceNum * 100) / 100))
      : 0.5;

    // Match subcategory first if provided, else top-level category
    const subMatch = item.subcategory
      ? matchCategoryName(item.subcategory, availableCategories)
      : null;
    const catMatch =
      subMatch && subMatch.category !== "Family & Others"
        ? subMatch
        : matchCategoryName(item.category, availableCategories);

    return {
      is_expense: true,
      amount: validAmount,
      currency: "INR",
      description,
      category: catMatch.category,
      category_id: catMatch.category_id,
      subcategory:
        typeof item.subcategory === "string" && item.subcategory.trim()
          ? item.subcategory.trim()
          : null,
      transaction_type: transactionType,
      expense_date: resolvedDate,
      expense_time: resolvedTime,
      time_inferred_from_entry: timeWasInferredFromEntry,
      payment_method: paymentMethod,
      confidence,
      needs_clarification: missingFields.length > 0 || confidence < 0.7,
      missing_fields: missingFields,
      original_input: originalInput,
    };
  });

  return {
    is_expense: true,
    items: normalizedItems,
    original_input: originalInput,
  };
}
