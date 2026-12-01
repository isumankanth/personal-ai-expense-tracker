import { PAYMENT_METHODS } from "../constants/payment-methods.js";

const VALID_PAYMENT_METHODS = new Set(PAYMENT_METHODS.map((pm) => pm.value));
const VALID_TRANSACTION_TYPES = new Set(["expense", "refund", "income"]);
const VALID_INPUT_METHODS = new Set(["voice", "text", "manual"]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export function isValidUuid(value) {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function normalizeTimeString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!TIME_REGEX.test(trimmed)) return null;
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
}

/**
 * Validates and normalizes an expense creation payload.
 * Never invents missing amounts or payment methods.
 */
export function validateExpenseCreate(input) {
  const errors = {};

  if (!input || typeof input !== "object") {
    return { valid: false, errors: { body: "Invalid request payload." }, data: null };
  }

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999.99) {
    errors.amount = "Amount must be a valid number greater than 0.";
  }

  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  if (!description || description.length > 300) {
    errors.description = "Description is required (1 to 300 characters).";
  }

  const expenseDate =
    typeof input.expense_date === "string" ? input.expense_date.trim() : "";
  if (!DATE_REGEX.test(expenseDate)) {
    errors.expense_date = "Expense date must be in YYYY-MM-DD format.";
  }

  const expenseTime = normalizeTimeString(input.expense_time);
  if (!expenseTime) {
    errors.expense_time = "Expense time must be in HH:mm or HH:mm:ss format.";
  }

  const categoryId =
    input.category_id === null ||
    input.category_id === undefined ||
    input.category_id === ""
      ? null
      : String(input.category_id).trim();
  if (categoryId !== null && !isValidUuid(categoryId)) {
    errors.category_id = "Category ID must be a valid UUID.";
  }

  const paymentMethod =
    typeof input.payment_method === "string"
      ? input.payment_method.trim().toLowerCase()
      : "unknown";
  if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
    errors.payment_method = "Unsupported payment method.";
  }

  const transactionType =
    typeof input.transaction_type === "string"
      ? input.transaction_type.trim().toLowerCase()
      : "expense";
  if (!VALID_TRANSACTION_TYPES.has(transactionType)) {
    errors.transaction_type = "Transaction type must be expense, refund, or income.";
  }

  const inputMethod =
    typeof input.input_method === "string"
      ? input.input_method.trim().toLowerCase()
      : "manual";
  if (!VALID_INPUT_METHODS.has(inputMethod)) {
    errors.input_method = "Input method must be voice, text, or manual.";
  }

  let id = null;
  if (input.id !== undefined && input.id !== null && input.id !== "") {
    if (!isValidUuid(String(input.id))) {
      errors.id = "Transaction ID must be a valid UUID.";
    } else {
      id = String(input.id).trim();
    }
  }

  const notes =
    typeof input.notes === "string" && input.notes.trim() !== ""
      ? input.notes.trim().slice(0, 1000)
      : null;

  const originalInput =
    typeof input.original_input === "string" && input.original_input.trim() !== ""
      ? input.original_input.trim().slice(0, 1000)
      : null;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      ...(id ? { id } : {}),
      amount: Math.round(amount * 100) / 100,
      currency: "INR",
      description,
      category_id: categoryId,
      expense_date: expenseDate,
      expense_time: expenseTime,
      payment_method: paymentMethod,
      transaction_type: transactionType,
      notes,
      original_input: originalInput,
      input_method: inputMethod,
    },
  };
}

/**
 * Validates and normalizes partial updates to an existing expense.
 */
export function validateExpenseUpdate(input) {
  const errors = {};
  const updates = {};

  if (!input || typeof input !== "object") {
    return { valid: false, errors: { body: "Invalid update payload." }, data: null };
  }

  if ("amount" in input) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999.99) {
      errors.amount = "Amount must be a valid number greater than 0.";
    } else {
      updates.amount = Math.round(amount * 100) / 100;
    }
  }

  if ("description" in input) {
    const description =
      typeof input.description === "string" ? input.description.trim() : "";
    if (!description || description.length > 300) {
      errors.description = "Description is required (1 to 300 characters).";
    } else {
      updates.description = description;
    }
  }

  if ("category_id" in input) {
    const categoryId =
      input.category_id === null ||
      input.category_id === undefined ||
      input.category_id === ""
        ? null
        : String(input.category_id).trim();
    if (categoryId !== null && !isValidUuid(categoryId)) {
      errors.category_id = "Category ID must be a valid UUID.";
    } else {
      updates.category_id = categoryId;
    }
  }

  if ("expense_date" in input) {
    const expenseDate =
      typeof input.expense_date === "string" ? input.expense_date.trim() : "";
    if (!DATE_REGEX.test(expenseDate)) {
      errors.expense_date = "Expense date must be in YYYY-MM-DD format.";
    } else {
      updates.expense_date = expenseDate;
    }
  }

  if ("expense_time" in input) {
    const expenseTime = normalizeTimeString(input.expense_time);
    if (!expenseTime) {
      errors.expense_time = "Expense time must be in HH:mm or HH:mm:ss format.";
    } else {
      updates.expense_time = expenseTime;
    }
  }

  if ("payment_method" in input) {
    const pm =
      typeof input.payment_method === "string"
        ? input.payment_method.trim().toLowerCase()
        : "";
    if (!VALID_PAYMENT_METHODS.has(pm)) {
      errors.payment_method = "Unsupported payment method.";
    } else {
      updates.payment_method = pm;
    }
  }

  if ("transaction_type" in input) {
    const tt =
      typeof input.transaction_type === "string"
        ? input.transaction_type.trim().toLowerCase()
        : "";
    if (!VALID_TRANSACTION_TYPES.has(tt)) {
      errors.transaction_type = "Transaction type must be expense, refund, or income.";
    } else {
      updates.transaction_type = tt;
    }
  }

  if ("notes" in input) {
    updates.notes =
      typeof input.notes === "string" && input.notes.trim() !== ""
        ? input.notes.trim().slice(0, 1000)
        : null;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  if (Object.keys(updates).length === 0) {
    return {
      valid: false,
      errors: { body: "At least one valid field is required to update." },
      data: null,
    };
  }

  return { valid: true, errors: {}, data: updates };
}
