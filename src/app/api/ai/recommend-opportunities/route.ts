import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { recommendOpportunitiesForStudent } from "@/lib/matching";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({ force: z.boolean().optional() }).optional();

/**
 * STUDENT: rank open opportunities for the signed-in student with Gemini
 * ("Recommended for you"). Results are cached in ai_matches.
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

  const parsed = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "student") {
      return NextResponse.json({ error: "Recommendations are for student accounts." }, { status: 403 });
    }

    const result = await recommendOpportunitiesForStudent(
      { db: supabase, admin: createAdminClient() },
      user.id,
      { force: parsed.data?.force },
    );
    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/ai/recommend-opportunities]", err);
    return NextResponse.json({ error: "Could not load recommendations. Please try again." }, { status: 500 });
  }
}
