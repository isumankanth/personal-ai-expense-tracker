import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/auth-guard";
import {
  ensureUserCategories,
  enrichExpensesWithCategories,
} from "@/lib/supabase/category-seed";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import {
  askGeminiReportAssistant,
  buildFinancialContextSummary,
} from "@/lib/ai/report-assistant";
import { getKolkataDateString } from "@/lib/utils/format";

/**
 * POST /api/report-assistant
 * Read-only Gemini AI assistant that summarizes and answers spending queries
 * using the authenticated user's real expenses, categories, and budgets.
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

  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 800) {
    return NextResponse.json(
      { error: "Please enter a question (1 to 800 characters)." },
      { status: 400 }
    );
  }

  const history = Array.isArray(body?.history) ? body.history.slice(-10) : [];

  const rate = checkRateLimit(`assistant:${user.id}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many assistant questions. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const [categories, expensesRes, budgetsRes] = await Promise.all([
      ensureUserCategories(supabase, user.id),
      supabase
        .from("expenses")
        .select("*")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("expense_date", { ascending: false })
        .order("expense_time", { ascending: false })
        .limit(1000),
      supabase
        .from("budgets")
        .select("*")
        .eq("user_id", user.id)
        .order("budget_month", { ascending: false }),
    ]);

    if (expensesRes.error) {
      return NextResponse.json(
        { error: expensesRes.error.message || "Failed to read expenses." },
        { status: 500 }
      );
    }
    if (budgetsRes.error) {
      return NextResponse.json(
        { error: budgetsRes.error.message || "Failed to read budgets." },
        { status: 500 }
      );
    }

    const enrichedExpenses = enrichExpensesWithCategories(
      expensesRes.data || [],
      categories
    );

    const referenceDateStr = getKolkataDateString(new Date());
    const financialContext = buildFinancialContextSummary(
      enrichedExpenses,
      categories,
      budgetsRes.data || [],
      referenceDateStr
    );

    const result = await askGeminiReportAssistant({
      question,
      history,
      financialContext,
    });

    return NextResponse.json({
      answer: result.answer,
      model: result.model,
      generatedAt: result.generatedAt,
      summaryMeta: {
        totalRecordCount: financialContext.totals.totalRecordCount,
        currentMonth: financialContext.currentMonthReport.month,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err?.name === "AbortError"
            ? "Gemini assistant timed out. Please try again."
            : err?.message || "Unable to answer your question right now.",
      },
      { status: 502 }
    );
  }
}
