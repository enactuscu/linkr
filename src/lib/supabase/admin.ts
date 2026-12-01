import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminConfigured, supabaseUrl } from "./env";

/**
 * SERVER ONLY. Bypasses Row Level Security using the service-role key.
 * Used for (1) saving AI match results and (2) reading aggregate student stats.
 * Never import this from a Client Component and never expose the key.
 */
export function createAdminClient(): SupabaseClient | null {
  if (!adminConfigured()) return null;
  return createClient(supabaseUrl(), process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
