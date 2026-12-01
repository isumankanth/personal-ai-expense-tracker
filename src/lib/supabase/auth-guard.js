import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "./server.js";

/**
 * Derives the authenticated user from the Supabase session cookie on the server.
 * Never trusts user_id supplied by client payloads.
 */
export async function requireAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      supabase: null,
      user: null,
      errorResponse: NextResponse.json(
        { error: "Supabase environment is not configured." },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      supabase,
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }

  return { supabase, user, errorResponse: null };
}
