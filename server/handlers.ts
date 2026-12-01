import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from "@/lib/supabase/env";
import { loadOpportunity, matchStudentsForOpportunity, recommendOpportunitiesForStudent } from "@/lib/matching";

export interface HandlerResult {
  status: number;
  body: unknown;
}

const json = (status: number, body: unknown): HandlerResult => ({ status, body });

/**
 * Supabase client that acts AS the signed-in user (Row Level Security applies),
 * built from the access token the browser sends in the Authorization header.
 */
function userClient(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl(), supabaseAnonKey(), {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Verifies the bearer token with Supabase. Returns the user and their client, or an error result. */
export async function authenticate(
  authorization: string | undefined,
): Promise<{ user: User; db: SupabaseClient } | HandlerResult> {
  if (!supabaseConfigured()) return json(503, { error: "Supabase is not configured on the AI service." });

  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? "");
  if (!match) return json(401, { error: "Please sign in." });

  const token = match[1].trim();
  const db = userClient(token);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return json(401, { error: "Your session has expired. Please sign in again." });
  return { user: data.user, db };
}

const matchBody = z.object({
  opportunityId: z.string().uuid(),
  force: z.boolean().optional(),
});

/** BUSINESS: rank students for one of the business's own opportunities. */
export async function matchStudents(db: SupabaseClient, user: User, rawBody: unknown): Promise<HandlerResult> {
  const parsed = matchBody.safeParse(rawBody);
  if (!parsed.success) return json(400, { error: "Invalid request." });

  try {
    const opp = await loadOpportunity(db, parsed.data.opportunityId);
    if (!opp) return json(404, { error: "Opportunity not found." });
    if (opp.business_id !== user.id) {
      return json(403, { error: "You can only match students for your own opportunities." });
    }
    const result = await matchStudentsForOpportunity({ db, admin: createAdminClient() }, opp.id, {
      force: parsed.data.force,
    });
    return json(200, result);
  } catch (err) {
    console.error("[ai/match-students]", err);
    return json(500, { error: "Could not load AI matches. Please try again." });
  }
}

const recommendBody = z.object({ force: z.boolean().optional() }).optional();

/** STUDENT: rank open opportunities for the signed-in student ("Recommended for you"). */
export async function recommendOpportunities(db: SupabaseClient, user: User, rawBody: unknown): Promise<HandlerResult> {
  const parsed = recommendBody.safeParse(rawBody ?? undefined);
  if (!parsed.success) return json(400, { error: "Invalid request." });

  try {
    const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "student") return json(403, { error: "Recommendations are for student accounts." });

    const result = await recommendOpportunitiesForStudent({ db, admin: createAdminClient() }, user.id, {
      force: parsed.data?.force,
    });
    return json(200, result);
  } catch (err) {
    console.error("[ai/recommend-opportunities]", err);
    return json(500, { error: "Could not load recommendations. Please try again." });
  }
}
