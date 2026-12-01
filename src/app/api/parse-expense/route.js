import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureUserCategories } from "@/lib/supabase/category-seed";
import { parseExpenseWithGroq } from "@/lib/ai/groq-parser";
import { checkRateLimit } from "@/lib/ai/rate-limit";

/**
 * POST /api/parse-expense
 * Parses natural-language Tamil/English expense input via Groq server-side.
 * Never saves transactions automatically—returns structured candidates for user confirmation.
 */
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 600) {
    return NextResponse.json(
      { error: "Please enter a short description (1 to 600 characters)." },
      { status: 400 }
    );
  }

  let userId = null;
  let categories = [];

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
        categories = await ensureUserCategories(supabase, user.id);
      }
    }
  } catch {
    // Allow parsing with default categories if session lookup fails or user is local-only
  }

  const forwardedFor = request.headers.get("x-forwarded-for") || "local";
  const rateKey = userId ? `user:${userId}` : `ip:${forwardedFor.split(",")[0].trim()}`;
  const rate = checkRateLimit(rateKey, { limit: 20, windowMs: 60_000 });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many AI parse requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const result = await parseExpenseWithGroq(text, { categories });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err?.name === "AbortError"
            ? "AI parser timed out. Please try again or enter manually."
            : err?.message || "Failed to parse expense text.",
      },
      { status: 502 }
    );
  }
}
