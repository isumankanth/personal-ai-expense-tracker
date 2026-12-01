import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import { buildMonthlyReport } from "@/services/report-service";

/**
 * GET /api/reports?mode=current_month|previous_month|custom_month|custom_range&month=YYYY-MM&from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export async function GET(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "current_month";
  const customMonth = searchParams.get("month") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  try {
    const categories = await ensureUserCategories(supabase, user.id);
    const { data: rows, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("expense_date", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load expenses for report." },
        { status: 500 }
      );
    }

    const enriched = enrichExpensesWithCategories(rows || [], categories);
    const report = buildMonthlyReport(enriched, {
      mode,
      customMonth,
      from,
      to,
    });

    return NextResponse.json(report);
  } catch {
    return NextResponse.json(
      { error: "Unexpected error generating report." },
      { status: 500 }
    );
  }
}
