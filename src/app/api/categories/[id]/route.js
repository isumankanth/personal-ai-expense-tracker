import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import { isValidUuid } from "@/lib/validation/expense";
import { validateCategoryUpdate } from "@/lib/validation/category";

/**
 * PATCH /api/categories/[id]
 */
export async function PATCH(request, context) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateCategoryUpdate(body);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Validation failed.", details: validation.errors },
      { status: 400 }
    );
  }

  try {
    const { data, error } = await supabase
      .from("categories")
      .update(validation.data)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "A category with this name already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Failed to update category." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    return NextResponse.json({ category: data });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while updating category." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/categories/[id]
 * Prevents deletion of categories referenced by existing records unless
 * `reassign_to_category_id` is supplied (via body or query parameter).
 */
export async function DELETE(request, context) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  let reassignTo = searchParams.get("reassign_to_category_id");
  if (!reassignTo) {
    try {
      const body = await request.json();
      if (body && body.reassign_to_category_id) {
        reassignTo = String(body.reassign_to_category_id).trim();
      }
    } catch {
      // Optional JSON body
    }
  }

  try {
    const { data: targetCategory, error: targetErr } = await supabase
      .from("categories")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (targetErr) {
      return NextResponse.json(
        { error: "Failed to inspect category." },
        { status: 500 }
      );
    }

    if (!targetCategory) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    // Collect this category and any child subcategories (which cascade on delete)
    const { data: childCategories } = await supabase
      .from("categories")
      .select("id")
      .eq("user_id", user.id)
      .eq("parent_id", id);

    const affectedCategoryIds = [
      id,
      ...(childCategories || []).map((child) => child.id),
    ];

    const { count: expenseCount, error: countErr } = await supabase
      .from("expenses")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .in("category_id", affectedCategoryIds);

    if (countErr) {
      return NextResponse.json(
        { error: "Failed to verify category references." },
        { status: 500 }
      );
    }

    if ((expenseCount || 0) > 0) {
      if (!reassignTo) {
        return NextResponse.json(
          {
            error:
              "This category is referenced by existing transactions. Select a replacement category before deleting.",
            requiresReassignment: true,
            referenceCount: expenseCount,
          },
          { status: 409 }
        );
      }

      if (!isValidUuid(reassignTo) || affectedCategoryIds.includes(reassignTo)) {
        return NextResponse.json(
          { error: "Invalid replacement category ID." },
          { status: 400 }
        );
      }

      const { data: replacement } = await supabase
        .from("categories")
        .select("id")
        .eq("id", reassignTo)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!replacement) {
        return NextResponse.json(
          { error: "Replacement category not found." },
          { status: 404 }
        );
      }

      const { error: reassignErr } = await supabase
        .from("expenses")
        .update({ category_id: reassignTo })
        .eq("user_id", user.id)
        .in("category_id", affectedCategoryIds);

      if (reassignErr) {
        return NextResponse.json(
          { error: "Failed to reassign linked transactions." },
          { status: 500 }
        );
      }
    }

    const { error: delErr } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (delErr) {
      return NextResponse.json(
        { error: "Failed to delete category." },
        { status: 500 }
      );
    }

    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while deleting category." },
      { status: 500 }
    );
  }
}
