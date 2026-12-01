import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import { ensureUserCategories } from "@/lib/supabase/category-seed";

export async function GET() {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json({
    profile: data || {
      id: user.id,
      display_name: user.user_metadata?.display_name || "",
      currency: "INR",
      timezone: "Asia/Kolkata",
    },
  });
}

export async function PATCH(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const displayName =
    typeof body?.display_name === "string"
      ? body.display_name.trim().slice(0, 80)
      : "";
  const currency =
    typeof body?.currency === "string" && body.currency.trim()
      ? body.currency.trim().slice(0, 10)
      : "INR";
  const timezone =
    typeof body?.timezone === "string" && body.timezone.trim()
      ? body.timezone.trim().slice(0, 60)
      : "Asia/Kolkata";

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        display_name: displayName,
        currency,
        timezone,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }

  await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  return NextResponse.json({ profile: data });
}

/**
 * DELETE /api/profile
 * Deletes all user financial records (expenses, budgets, sync metadata, custom categories)
 * when explicitly confirmed.
 */
export async function DELETE(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  if (body?.confirm !== "DELETE_ALL_DATA") {
    return NextResponse.json(
      { error: "Explicit confirmation required." },
      { status: 400 }
    );
  }

  try {
    await supabase.from("expenses").delete().eq("user_id", user.id);
    await supabase.from("budgets").delete().eq("user_id", user.id);
    await supabase.from("sync_metadata").delete().eq("user_id", user.id);
    await supabase.from("categories").delete().eq("user_id", user.id);
    await ensureUserCategories(supabase, user.id);

    return NextResponse.json({ cleared: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to clear personal data." },
      { status: 500 }
    );
  }
}
