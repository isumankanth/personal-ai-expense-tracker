async function parseApiResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "Request failed.");
    error.status = response.status;
    error.details = payload.details || null;
    error.requiresReassignment = Boolean(payload.requiresReassignment);
    error.referenceCount = payload.referenceCount || 0;
    throw error;
  }
  return payload;
}

export async function fetchExpenses(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  const res = await fetch(`/api/expenses${query ? `?${query}` : ""}`, {
    method: "GET",
    cache: "no-store",
  });
  return parseApiResponse(res);
}

export async function fetchExpenseById(id) {
  const res = await fetch(`/api/expenses/${encodeURIComponent(id)}`, {
    method: "GET",
    cache: "no-store",
  });
  return parseApiResponse(res);
}

export async function createExpenseRecord(payload) {
  const res = await fetch("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

export async function updateExpenseRecord(id, payload) {
  const res = await fetch(`/api/expenses/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

export async function deleteExpenseRecord(id) {
  const res = await fetch(`/api/expenses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return parseApiResponse(res);
}

export async function fetchCategories() {
  const res = await fetch("/api/categories", {
    method: "GET",
    cache: "no-store",
  });
  return parseApiResponse(res);
}

export async function createCategoryRecord(payload) {
  const res = await fetch("/api/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

export async function updateCategoryRecord(id, payload) {
  const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

export async function deleteCategoryRecord(id, reassignToCategoryId = null) {
  const query = reassignToCategoryId
    ? `?reassign_to_category_id=${encodeURIComponent(reassignToCategoryId)}`
    : "";
  const res = await fetch(`/api/categories/${encodeURIComponent(id)}${query}`, {
    method: "DELETE",
  });
  return parseApiResponse(res);
}
