import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const REQUIRED_TABLES = [
  "profiles",
  "categories",
  "expenses",
  "budgets",
  "sync_metadata",
];

function getPublicProjectRef() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  try {
    return new URL(raw).hostname.split(".")[0] || null;
  } catch {
    return null;
  }
}

/**
 * Checks whether Supabase Auth is reachable, whether required schema tables exist,
 * and (when signed in) whether the authenticated user role has table access.
 * Does not expose credentials, emails, or financial records.
 */
export async function GET() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!configured) {
    return NextResponse.json(
      {
        configured: false,
        projectRef: null,
        authenticated: false,
        schemaReady: false,
        tables: {},
        userTableAccess: {},
        userAccessError: null,
      },
      { status: 503 }
    );
  }

  let authenticated = false;
  const userTableAccess = {};
  let userAccessError = null;

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      authenticated = Boolean(data?.user);

      if (authenticated) {
        const [catRes, expRes] = await Promise.all([
          supabase.from("categories").select("id", { head: true, count: "exact" }),
          supabase.from("expenses").select("id", { head: true, count: "exact" }),
        ]);
        userTableAccess.categories = !catRes.error;
        userTableAccess.expenses = !expRes.error;
        if (catRes.error) {
          userAccessError = catRes.error.message;
        } else if (expRes.error) {
          userAccessError = expRes.error.message;
        }
      }
    }
  } catch {
    authenticated = false;
  }

  const admin = createSupabaseAdminClient();
  const tables = {};
  let schemaReady = false;

  if (admin) {
    const results = await Promise.all(
      REQUIRED_TABLES.map(async (table) => {
        const { error } = await admin
          .from(table)
          .select("id", { head: true, count: "exact" });
        return [table, !error];
      })
    );
    for (const [table, ok] of results) {
      tables[table] = ok;
    }
    schemaReady = results.every(([, ok]) => ok);
  }

  return NextResponse.json({
    configured,
    projectRef: getPublicProjectRef(),
    authenticated,
    schemaReady,
    tables,
    userTableAccess,
    userAccessError,
  });
}
