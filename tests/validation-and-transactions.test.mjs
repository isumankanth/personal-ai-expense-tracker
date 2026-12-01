import test from "node:test";
import assert from "node:assert/strict";
import {
  validateExpenseCreate,
  validateExpenseUpdate,
} from "../src/lib/validation/expense.js";
import {
  validateCategoryCreate,
  validateCategoryUpdate,
} from "../src/lib/validation/category.js";
import {
  filterAndSortTransactions,
  groupTransactionsByDate,
} from "../src/lib/utils/transactions.js";

test("validateExpenseCreate validates valid manual entry and normalizes time", () => {
  const res = validateExpenseCreate({
    amount: "150.5",
    description: "  Lunch at mess  ",
    category_id: "11111111-1111-4111-8111-111111111111",
    expense_date: "2026-11-30",
    expense_time: "13:15",
  });

  assert.equal(res.valid, true);
  assert.equal(res.data.amount, 150.5);
  assert.equal(res.data.description, "Lunch at mess");
  assert.equal(res.data.expense_time, "13:15:00");
  assert.equal(res.data.payment_method, "unknown");
  assert.equal(res.data.transaction_type, "expense");
  assert.equal(res.data.currency, "INR");
});

test("validateExpenseCreate rejects missing amount, missing description, and bad payment method", () => {
  const missingAmt = validateExpenseCreate({
    amount: 0,
    description: "Tea",
    expense_date: "2026-11-30",
    expense_time: "10:00",
  });
  assert.equal(missingAmt.valid, false);
  assert.ok(missingAmt.errors.amount);

  const missingDesc = validateExpenseCreate({
    amount: 50,
    description: "   ",
    expense_date: "2026-11-30",
    expense_time: "10:00",
  });
  assert.equal(missingDesc.valid, false);
  assert.ok(missingDesc.errors.description);

  const badPayment = validateExpenseCreate({
    amount: 50,
    description: "Tea",
    expense_date: "2026-11-30",
    expense_time: "10:00",
    payment_method: "crypto",
  });
  assert.equal(badPayment.valid, false);
  assert.ok(badPayment.errors.payment_method);
});

test("validateExpenseUpdate handles partial updates and rejects empty payloads", () => {
  const empty = validateExpenseUpdate({});
  assert.equal(empty.valid, false);

  const valid = validateExpenseUpdate({ amount: 75, payment_method: "upi" });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.data, { amount: 75, payment_method: "upi" });
});

test("validateCategoryCreate and validateCategoryUpdate enforce names and hex colors", () => {
  const bad = validateCategoryCreate({ name: "", color: "red" });
  assert.equal(bad.valid, false);

  const ok = validateCategoryCreate({
    name: "Snacks",
    color: "#ea580c",
    icon: "coffee",
    parent_id: "11111111-1111-4111-8111-111111111111",
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.color, "#EA580C");

  const updBad = validateCategoryUpdate({ color: "123" });
  assert.equal(updBad.valid, false);
});

test("filterAndSortTransactions and groupTransactionsByDate compute accurate daily totals", () => {
  const records = [
    {
      id: "a",
      amount: 50,
      description: "Tea",
      category_id: "cat1",
      parent_category_id: "cat1",
      category_name: "Food & Drinks",
      expense_date: "2026-11-30",
      expense_time: "09:00:00",
      payment_method: "cash",
      transaction_type: "expense",
    },
    {
      id: "b",
      amount: 150,
      description: "Lunch",
      category_id: "cat1",
      parent_category_id: "cat1",
      category_name: "Food & Drinks",
      expense_date: "2026-11-30",
      expense_time: "13:30:00",
      payment_method: "upi",
      transaction_type: "expense",
    },
    {
      id: "c",
      amount: 30,
      description: "Refund",
      category_id: "cat1",
      parent_category_id: "cat1",
      category_name: "Food & Drinks",
      expense_date: "2026-11-30",
      expense_time: "15:00:00",
      payment_method: "upi",
      transaction_type: "refund",
    },
    {
      id: "d",
      amount: 500,
      description: "Petrol",
      category_id: "cat2",
      parent_category_id: "cat2",
      category_name: "Transportation",
      expense_date: "2026-11-29",
      expense_time: "18:00:00",
      payment_method: "upi",
      transaction_type: "expense",
    },
    {
      id: "e",
      amount: 900,
      description: "Deleted",
      category_id: "cat2",
      expense_date: "2026-11-29",
      expense_time: "19:00:00",
      deleted_at: "2026-11-29T19:05:00Z",
    },
  ];

  const upiOnly = filterAndSortTransactions(records, {
    paymentMethod: "upi",
    sort: "oldest",
  });
  assert.deepEqual(
    upiOnly.map((r) => r.id),
    ["d", "b", "c"]
  );

  const allNewest = filterAndSortTransactions(records, { sort: "newest" });
  const grouped = groupTransactionsByDate(allNewest);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].date, "2026-11-30");
  assert.equal(grouped[0].totalExpense, 200);
  assert.equal(grouped[0].totalRefundOrIncome, 30);
  assert.equal(grouped[1].date, "2026-11-29");
  assert.equal(grouped[1].totalExpense, 500);
});
