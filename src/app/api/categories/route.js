import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import { ensureUserCategories } from "@/lib/supabase/category-seed";
import { validateCategoryCreate } from "@/lib/validation/category";

/**
 * GET /api/categories
 */
export async function GET() {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  try {
    const categories = await ensureUserCategories(supabase, user.id);
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json(
      { error: "Failed to load categories." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/categories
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

  const validation = validateCategoryCreate(body);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Validation failed.", details: validation.errors },
      { status: 400 }
    );
  }

  try {
    const categories = await ensureUserCategories(supabase, user.id);

    if (validation.data.parent_id) {
      const parent = categories.find(
        (cat) => cat.id === validation.data.parent_id && !cat.parent_id
      );
      if (!parent) {
        return NextResponse.json(
          { error: "Parent category must be an existing top-level category." },
          { status: 400 }
        );
      }
    }

    const { data: created, error } = await supabase
      .from("categories")
      .insert({
        ...validation.data,
        user_id: user.id,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "A category with this name already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Failed to create category." },
        { status: 500 }
      );
    }

    return NextResponse.json({ category: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while creating category." },
      { status: 500 }
    );
  }
}
