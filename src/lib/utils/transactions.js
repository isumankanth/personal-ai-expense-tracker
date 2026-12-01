/**
 * Filters, sorts, and groups transaction records by expense_date with daily totals.
 */

export function filterAndSortTransactions(transactions = [], filters = {}) {
  const search = (filters.search || "").trim().toLowerCase();
  const categoryId = filters.categoryId || "";
  const dateFrom = filters.dateFrom || "";
  const dateTo = filters.dateTo || "";
  const paymentMethod = filters.paymentMethod || "";
  const transactionType = filters.transactionType || "";
  const minAmount =
    filters.minAmount !== "" && filters.minAmount !== undefined && filters.minAmount !== null
      ? Number(filters.minAmount)
      : null;
  const maxAmount =
    filters.maxAmount !== "" && filters.maxAmount !== undefined && filters.maxAmount !== null
      ? Number(filters.maxAmount)
      : null;
  const sortOrder = filters.sort === "oldest" ? "oldest" : "newest";

  const filtered = transactions.filter((tx) => {
    if (tx.deleted_at) return false;

    if (search) {
      const haystack = `${tx.description || ""} ${tx.notes || ""} ${tx.category_name || ""}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    if (categoryId && tx.category_id !== categoryId && tx.parent_category_id !== categoryId) {
      return false;
    }

    if (dateFrom && (tx.expense_date || "") < dateFrom) return false;
    if (dateTo && (tx.expense_date || "") > dateTo) return false;

    if (paymentMethod && tx.payment_method !== paymentMethod) return false;
    if (transactionType && tx.transaction_type !== transactionType) return false;

    const amt = Number(tx.amount) || 0;
    if (minAmount !== null && Number.isFinite(minAmount) && amt < minAmount) return false;
    if (maxAmount !== null && Number.isFinite(maxAmount) && amt > maxAmount) return false;

    return true;
  });

  filtered.sort((a, b) => {
    const dateCmp = String(a.expense_date || "").localeCompare(String(b.expense_date || ""));
    const timeCmp = String(a.expense_time || "").localeCompare(String(b.expense_time || ""));
    const createdCmp = String(a.created_at || "").localeCompare(String(b.created_at || ""));
    const combined = dateCmp !== 0 ? dateCmp : timeCmp !== 0 ? timeCmp : createdCmp;
    return sortOrder === "oldest" ? combined : -combined;
  });

  return filtered;
}

/**
 * Groups an already-sorted transaction array by expense_date while preserving sort order,
 * and computes daily expense totals (excluding refunds/income from spending total).
 *
 * @param {Array<Object>} transactions
 * @returns {Array<{ date: string, totalExpense: number, totalRefundOrIncome: number, count: number, items: Array<Object> }>}
 */
export function groupTransactionsByDate(transactions = []) {
  const groups = [];
  const groupIndexByDate = new Map();

  for (const tx of transactions) {
    const dateKey = tx.expense_date || "Unknown";
    let idx = groupIndexByDate.get(dateKey);

    if (idx === undefined) {
      idx = groups.length;
      groupIndexByDate.set(dateKey, idx);
      groups.push({
        date: dateKey,
        totalExpense: 0,
        totalRefundOrIncome: 0,
        count: 0,
        items: [],
      });
    }

    const group = groups[idx];
    const amt = Number(tx.amount) || 0;
    if ((tx.transaction_type || "expense") === "expense") {
      group.totalExpense += amt;
    } else {
      group.totalRefundOrIncome += amt;
    }
    group.count += 1;
    group.items.push(tx);
  }

  return groups;
}
