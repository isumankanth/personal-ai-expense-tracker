import { createBrowserClient } from "@supabase/ssr";

let browserClient = null;

/**
 * Returns a singleton Supabase browser client configured with public env vars.
 * Returns null if Supabase public environment variables are not configured.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  if (!browserClient) {
    browserClient = createBrowserClient(url, anonKey);
  }

  return browserClient;
}
