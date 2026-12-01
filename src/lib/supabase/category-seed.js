import { DEFAULT_CATEGORIES } from "@/lib/constants/categories.js";

/**
 * Fetches all categories for the authenticated user and seeds default categories
 * if none exist yet (handles users created before the DB signup trigger).
 */
export async function ensureUserCategories(supabase, userId) {
  const { data: existing, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  if (existing && existing.length > 0) {
    return existing;
  }

  // Insert root categories first, then subcategories referencing parent_id
  for (const cat of DEFAULT_CATEGORIES) {
    const { data: insertedRoot, error: rootErr } = await supabase
      .from("categories")
      .insert({
        user_id: userId,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        parent_id: null,
        is_default: true,
      })
      .select("*")
      .single();

    if (rootErr) {
      // Handle race condition if another concurrent request seeded simultaneously
      if (rootErr.code === "23505") {
        continue;
      }
      throw rootErr;
    }

    if (cat.subcategories && cat.subcategories.length > 0 && insertedRoot) {
      const subRows = cat.subcategories.map((subName) => ({
        user_id: userId,
        name: subName,
        icon: cat.icon,
        color: cat.color,
        parent_id: insertedRoot.id,
        is_default: true,
      }));
      const { error: subErr } = await supabase.from("categories").insert(subRows);
      if (subErr && subErr.code !== "23505") {
        throw subErr;
      }
    }
  }

  const { data: seeded, error: refetchErr } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (refetchErr) {
    throw refetchErr;
  }

  return seeded || [];
}

/**
 * Enriches flat expense rows with category metadata for display & filtering.
 */
export function enrichExpensesWithCategories(expenses = [], categories = []) {
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  return expenses.map((expense) => {
    const cat = expense.category_id ? categoryMap.get(expense.category_id) : null;
    const parent =
      cat && cat.parent_id ? categoryMap.get(cat.parent_id) : null;

    return {
      ...expense,
      amount: Number(expense.amount),
      category_name: cat
        ? parent
          ? `${parent.name} / ${cat.name}`
          : cat.name
        : "Family & Others",
      category_short_name: cat ? cat.name : "Family & Others",
      category_color: cat ? cat.color : "#64748B",
      category_icon: cat ? cat.icon : "users",
      parent_category_id: cat ? cat.parent_id || cat.id : null,
      sync_status: "synced",
    };
  });
}
