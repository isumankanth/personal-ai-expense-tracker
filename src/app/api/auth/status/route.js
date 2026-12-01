import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const REQUIRED_TABLES = ["profiles", "categories", "expenses", "budgets", "sync_metadata"];

/**
 * Checks whether Supabase Auth is reachable and whether required schema tables exist.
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
        authenticated: false,
        schemaReady: false,
        tables: {},
      },
      { status: 503 }
    );
  }

  let authenticated = false;
  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      authenticated = Boolean(data?.user);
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
    authenticated,
    schemaReady,
    tables,
  });
}
