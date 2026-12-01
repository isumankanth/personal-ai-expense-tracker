import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import { isValidUuid } from "@/lib/validation/expense";
import { getKolkataDateString } from "@/lib/utils/format";

function normalizeBudgetMonth(monthInput) {
  if (typeof monthInput === "string" && /^\d{4}-\d{2}$/.test(monthInput.trim())) {
    return `${monthInput.trim()}-01`;
  }
  if (typeof monthInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(monthInput.trim())) {
    return `${monthInput.trim().slice(0, 7)}-01`;
  }
  const today = getKolkataDateString(new Date());
  return `${today.slice(0, 7)}-01`;
}

/**
 * GET /api/budgets?month=YYYY-MM
 */
export async function GET(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const budgetMonth = normalizeBudgetMonth(searchParams.get("month"));

  const { data, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("user_id", user.id)
    .eq("budget_month", budgetMonth)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to load budgets." }, { status: 500 });
  }

  return NextResponse.json({
    budget_month: budgetMonth,
    budgets: (data || []).map((b) => ({ ...b, amount: Number(b.amount) })),
  });
}

/**
 * POST /api/budgets
 * Upserts a monthly overall budget (category_id = null) or category-specific budget.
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

  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 999999999.99) {
    return NextResponse.json(
      { error: "Budget amount must be 0 or greater." },
      { status: 400 }
    );
  }

  const budgetMonth = normalizeBudgetMonth(body?.budget_month || body?.month);
  const categoryId =
    body?.category_id === null ||
    body?.category_id === undefined ||
    body?.category_id === ""
      ? null
      : String(body.category_id).trim();

  if (categoryId !== null && !isValidUuid(categoryId)) {
    return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
  }

  try {
    let existingQuery = supabase
      .from("budgets")
      .select("id")
      .eq("user_id", user.id)
      .eq("budget_month", budgetMonth);

    existingQuery = categoryId
      ? existingQuery.eq("category_id", categoryId)
      : existingQuery.is("category_id", null);

    const { data: existing } = await existingQuery.maybeSingle();

    if (existing) {
      const { data: updated, error: updErr } = await supabase
        .from("budgets")
        .update({ amount: Math.round(amount * 100) / 100 })
        .eq("id", existing.id)
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: "Failed to update budget." }, { status: 500 });
      }
      return NextResponse.json({
        budget: { ...updated, amount: Number(updated.amount) },
      });
    }

    const { data: created, error: insErr } = await supabase
      .from("budgets")
      .insert({
        user_id: user.id,
        category_id: categoryId,
        amount: Math.round(amount * 100) / 100,
        budget_month: budgetMonth,
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: "Failed to save budget." }, { status: 500 });
    }

    return NextResponse.json(
      { budget: { ...created, amount: Number(created.amount) } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Unexpected error saving budget." }, { status: 500 });
  }
}

/**
 * DELETE /api/budgets?id=UUID
 */
export async function DELETE(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid budget ID." }, { status: 400 });
  }

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: "Failed to delete budget." }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id });
}
