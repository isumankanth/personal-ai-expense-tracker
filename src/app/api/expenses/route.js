import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import { validateExpenseCreate, isValidUuid } from "@/lib/validation/expense";

/**
 * GET /api/expenses
 * Lists non-deleted expenses for the authenticated user with optional server-side filters and pagination.
 */
export async function GET(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const categoryId = (searchParams.get("category_id") || "").trim();
    const dateFrom = (searchParams.get("date_from") || "").trim();
    const dateTo = (searchParams.get("date_to") || "").trim();
    const paymentMethod = (searchParams.get("payment_method") || "").trim();
    const transactionType = (searchParams.get("transaction_type") || "").trim();
    const minAmount = searchParams.get("min_amount");
    const maxAmount = searchParams.get("max_amount");
    const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 200, 1), 500);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    const categories = await ensureUserCategories(supabase, user.id);

    let query = supabase
      .from("expenses")
      .select("*", { count: "exact" })
      .eq("user_id", user.id)
      .is("deleted_at", null);

    if (search) {
      query = query.or(`description.ilike.%${search}%,notes.ilike.%${search}%`);
    }

    if (categoryId && isValidUuid(categoryId)) {
      const childIds = categories
        .filter((c) => c.parent_id === categoryId)
        .map((c) => c.id);
      const targetIds = [categoryId, ...childIds];
      query = query.in("category_id", targetIds);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      query = query.gte("expense_date", dateFrom);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      query = query.lte("expense_date", dateTo);
    }
    if (paymentMethod) {
      query = query.eq("payment_method", paymentMethod);
    }
    if (transactionType) {
      query = query.eq("transaction_type", transactionType);
    }
    if (minAmount !== null && minAmount !== "" && Number.isFinite(Number(minAmount))) {
      query = query.gte("amount", Number(minAmount));
    }
    if (maxAmount !== null && maxAmount !== "" && Number.isFinite(Number(maxAmount))) {
      query = query.lte("amount", Number(maxAmount));
    }

    const ascending = sort === "oldest";
    query = query
      .order("expense_date", { ascending })
      .order("expense_time", { ascending })
      .order("created_at", { ascending })
      .range(offset, offset + limit - 1);

    const { data: rows, count, error } = await query;

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch expenses." },
        { status: 500 }
      );
    }

    const enriched = enrichExpensesWithCategories(rows || [], categories);

    return NextResponse.json({
      expenses: enriched,
      total: count ?? enriched.length,
      limit,
      offset,
    });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while loading expenses." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/expenses
 * Creates a validated expense record owned by the authenticated user.
 */
export async function POST(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateExpenseCreate(body);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Validation failed.", details: validation.errors },
      { status: 400 }
    );
  }

  try {
    const categories = await ensureUserCategories(supabase, user.id);

    if (validation.data.category_id) {
      const ownsCategory = categories.some(
        (cat) => cat.id === validation.data.category_id
      );
      if (!ownsCategory) {
        return NextResponse.json(
          { error: "Selected category does not exist." },
          { status: 400 }
        );
      }
    }

    const payload = {
      ...validation.data,
      user_id: user.id,
    };

    const { data: created, error } = await supabase
      .from("expenses")
      .insert(payload)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505" && payload.id) {
        // Idempotent duplicate handling if UUID already exists for this user
        const { data: existing } = await supabase
          .from("expenses")
          .select("*")
          .eq("id", payload.id)
          .eq("user_id", user.id)
          .maybeSingle();
        if (existing) {
          const [enrichedExisting] = enrichExpensesWithCategories(
            [existing],
            categories
          );
          return NextResponse.json({ expense: enrichedExisting }, { status: 200 });
        }
      }

      return NextResponse.json(
        { error: "Failed to save expense." },
        { status: 500 }
      );
    }

    const [enriched] = enrichExpensesWithCategories([created], categories);
    return NextResponse.json({ expense: enriched }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while saving expense." },
      { status: 500 }
    );
  }
}
