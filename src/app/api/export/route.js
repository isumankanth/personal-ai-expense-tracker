import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import {
  filterExpensesForExport,
  generateExpensesCsv,
} from "@/lib/utils/export-import";

/**
 * POST /api/export
 * Generates sanitized CSV or JSON backups for the authenticated user.
 */
export async function POST(request) {
  const { supabase, user, errorResponse } = await requireAuthenticatedUser();
  if (errorResponse) return errorResponse;

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const format = body?.format === "json" ? "json" : "csv";
  const range = body?.range || "all";
  const from = body?.from || "";
  const to = body?.to || "";

  try {
    const [categories, expensesRes, budgetsRes] = await Promise.all([
      ensureUserCategories(supabase, user.id),
      supabase
        .from("expenses")
        .select("*")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("expense_date", { ascending: false }),
      supabase.from("budgets").select("*").eq("user_id", user.id),
    ]);

    if (expensesRes.error) {
      return NextResponse.json({ error: "Failed to export data." }, { status: 500 });
    }

    const enriched = enrichExpensesWithCategories(
      expensesRes.data || [],
      categories
    );
    const filtered = filterExpensesForExport(enriched, { range, from, to });

    if (format === "json") {
      return NextResponse.json({
        exportedAt: new Date().toISOString(),
        version: 1,
        expenses: filtered,
        categories,
        budgets: budgetsRes.data || [],
      });
    }

    const csv = generateExpensesCsv(filtered);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="expenses-${range}.csv"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error exporting data." },
      { status: 500 }
    );
  }
}
