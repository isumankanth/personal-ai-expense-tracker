import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import { isValidUuid, validateExpenseUpdate } from "@/lib/validation/expense";

/**
 * GET /api/expenses/[id]
 */
export async function GET(_request, context) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid transaction ID." }, { status: 400 });
  }

  try {
    const categories = await ensureUserCategories(supabase, user.id);
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to load transaction." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    const [enriched] = enrichExpensesWithCategories([data], categories);
    return NextResponse.json({ expense: enriched });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while loading transaction." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/expenses/[id]
 */
export async function PATCH(request, context) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid transaction ID." }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateExpenseUpdate(body);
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

    const { data, error } = await supabase
      .from("expenses")
      .update(validation.data)
      .eq("id", id)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to update transaction." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    const [enriched] = enrichExpensesWithCategories([data], categories);
    return NextResponse.json({ expense: enriched });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while updating transaction." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/expenses/[id]
 * Soft-deletes the expense (preserves audit/sync consistency).
 */
export async function DELETE(_request, context) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid transaction ID." }, { status: 400 });
  }

  try {
    const { data, error } = await supabase
      .from("expenses")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to delete transaction." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id: data.id });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while deleting transaction." },
      { status: 500 }
    );
  }
}
