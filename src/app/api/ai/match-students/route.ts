import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { loadOpportunity, matchStudentsForOpportunity } from "@/lib/matching";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  opportunityId: z.string().uuid(),
  force: z.boolean().optional(),
});

/**
 * BUSINESS: rank students for one of the business's opportunities with Gemini.
 * Results are cached in ai_matches, so repeat calls are instant.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    const opp = await loadOpportunity(supabase, parsed.data.opportunityId);
    if (!opp) return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
    if (opp.business_id !== user.id) {
      return NextResponse.json({ error: "You can only match students for your own opportunities." }, { status: 403 });
    }

    const result = await matchStudentsForOpportunity(
      { db: supabase, admin: createAdminClient() },
      opp.id,
      { force: parsed.data.force },
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/ai/match-students]", err);
    return NextResponse.json({ error: "Could not load AI matches. Please try again." }, { status: 500 });
  }
}
