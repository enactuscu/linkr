/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { GEMINI_MODEL, GeminiError, generateJson, matchBatchSchema } from "@/lib/gemini";
import type {
  AiRunInfo,
  ApplicationStatus,
  CandidateMatch,
  MatchResult,
  Opportunity,
  RecommendedOpportunity,
  StudentSummary,
} from "@/lib/types";

/**
 * `db`    - client used for reads. In the web app this is the signed-in user's client
 *           (Row Level Security applies). In the seed script it is the admin client.
 * `admin` - service-role client used to SAVE ai_matches and to read aggregate stats.
 *           May be null if SUPABASE_SERVICE_ROLE_KEY is not configured.
 */
export interface MatchContext {
  db: SupabaseClient;
  admin: SupabaseClient | null;
}

/** Most students sent to Gemini for one opportunity. */
const MAX_CANDIDATES = 30;
/** How many recent students the pre-filter picks those candidates from. */
const CANDIDATE_POOL = 300;
const MAX_OPPORTUNITIES = 30;

// ---------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------
const SYSTEM_PROMPT = `You are the matching engine of LINKR, a marketplace that connects university students with small businesses for campus sales campaigns and digital service projects. You score how well students fit opportunities.

Rules:
- Use ONLY the facts provided. Never invent skills, experience, universities or results.
- Score from 0 to 100. 90-100 = excellent fit (skills, campus and experience all line up); 75-89 = strong fit; 55-74 = partial fit; 30-54 = weak fit; below 30 = poor fit.
- Weigh: overlap with the required skills; whether the student's university matches the campus or target audience; relevant experience; campus network reach (for sales campaigns); completed projects and sales performance.
- For campus sales campaigns, campus network size, sales/marketing experience and being on the target campus matter most. For digital service projects, technical skills and relevant project experience matter most.
- Spread the scores realistically. Do not give every candidate a similar score.
- "explanation": one or two plain sentences (max 45 words) that cite concrete facts from the profile.
- "strengths": up to 3 short phrases. "gaps": up to 2 short phrases, or an empty array if there are none.
- Return exactly one entry for every id you are given, copying each id exactly.`;

const batchResultSchema = z.object({
  matches: z.array(
    z.object({
      id: z.string(),
      score: z.coerce.number(),
      explanation: z.string(),
      strengths: z.array(z.string()).default([]),
      gaps: z.array(z.string()).default([]),
    }),
  ),
});

function tidy(entry: z.infer<typeof batchResultSchema>["matches"][number]): MatchResult {
  const score = Math.max(0, Math.min(100, Math.round(Number.isFinite(entry.score) ? entry.score : 0)));
  return {
    score,
    explanation: entry.explanation.trim().slice(0, 500),
    strengths: entry.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 3),
    gaps: entry.gaps.map((s) => s.trim()).filter(Boolean).slice(0, 2),
  };
}

/** Sends one prompt to Gemini and returns a Map of id -> MatchResult for the ids we asked about. */
async function scoreBatch(prompt: string, expectedIds: string[]): Promise<Map<string, MatchResult>> {
  const raw = await generateJson({ system: SYSTEM_PROMPT, prompt, schema: matchBatchSchema });
  const parsed = batchResultSchema.safeParse(raw);
  if (!parsed.success) throw new GeminiError("Gemini returned data in an unexpected format.", parsed.error);

  const wanted = new Set(expectedIds);
  const out = new Map<string, MatchResult>();
  for (const entry of parsed.data.matches) {
    if (wanted.has(entry.id)) out.set(entry.id, tidy(entry));
  }
  if (out.size === 0) throw new GeminiError("Gemini did not return any usable scores.");
  return out;
}

// ---------------------------------------------------------------------
// Fingerprints: if nothing relevant changed, we reuse the saved score
// ---------------------------------------------------------------------
const sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

function opportunityFingerprint(o: Opportunity) {
  return {
    type: o.type,
    title: o.title,
    description: o.description,
    university: o.university,
    product: o.product,
    preferred_experience: o.preferred_experience,
    target_audience: o.target_audience,
    compensation_type: o.compensation_type,
    compensation_amount: Number(o.compensation_amount),
    skills: (o.opportunity_skills ?? []).map((s) => s.skill.toLowerCase()).sort(),
  };
}

function studentFingerprint(s: StudentSummary) {
  return {
    university: s.university,
    department: s.department,
    skills: s.skills.map((x) => x.toLowerCase()).sort(),
    interests: s.interests.map((x) => x.toLowerCase()).sort(),
    experience: s.experience,
    campus_network_size: s.campus_network_size,
    completed_opportunities: s.completed_opportunities,
    sales_count: s.sales_count,
  };
}

const pairHash = (o: Opportunity, s: StudentSummary) => sha([opportunityFingerprint(o), studentFingerprint(s)]);

// ---------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------
const OPP_SELECT =
  "*, business_profiles(business_name, industry, logo_url, rating), opportunity_skills(skill)";

function normaliseOpportunity(row: any): Opportunity {
  const bp = Array.isArray(row.business_profiles) ? row.business_profiles[0] : row.business_profiles;
  return {
    ...row,
    compensation_amount: Number(row.compensation_amount),
    business_profiles: bp ?? null,
    opportunity_skills: row.opportunity_skills ?? [],
  } as Opportunity;
}

export async function loadOpportunity(db: SupabaseClient, id: string): Promise<Opportunity | null> {
  const { data, error } = await db.from("opportunities").select(OPP_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normaliseOpportunity(data) : null;
}

const STUDENT_SELECT =
  "id, university, department, interests, experience, avatar_url, rating, completed_opportunities, campus_network_size, created_at, profiles!inner(full_name), student_skills(skill)";

/** Raw student rows, newest first. */
async function fetchStudentRows(db: SupabaseClient, opts: { ids?: string[]; limit: number }): Promise<any[]> {
  if (opts.ids && opts.ids.length === 0) return [];
  let query = db
    .from("student_profiles")
    .select(STUDENT_SELECT)
    .order("created_at", { ascending: false })
    .limit(opts.limit);
  if (opts.ids) query = query.in("id", opts.ids);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as any[];
}

/**
 * Picks which students to score for an opportunity (we can't send everyone to Gemini).
 * Applicants always come first; the rest are ranked by a cheap pre-filter:
 * overlap with the required skills, then same university, then newest.
 */
function shortlistCandidates(rows: any[], opportunity: Opportunity, applicantIds: Set<string>): any[] {
  const wanted = new Set((opportunity.opportunity_skills ?? []).map((s) => s.skill.trim().toLowerCase()));
  const campus = opportunity.university?.trim().toLowerCase() || null;
  const relevance = (r: any) => {
    const skills: string[] = (r.student_skills ?? []).map((x: any) => String(x.skill).trim().toLowerCase());
    let score = skills.filter((k) => wanted.has(k)).length * 10;
    if (campus && String(r.university ?? "").trim().toLowerCase() === campus) score += 5;
    return score;
  };

  const seen = new Set<string>();
  const unique = rows.filter((r) => !seen.has(r.id) && seen.add(r.id));
  // Array.prototype.sort is stable, so equal scores keep the newest-first order.
  return unique
    .map((r) => ({ r, applied: applicantIds.has(r.id), score: relevance(r) }))
    .sort((a, b) => Number(b.applied) - Number(a.applied) || b.score - a.score)
    .slice(0, MAX_CANDIDATES)
    .map((x) => x.r);
}

/**
 * Student summaries. With `ids`, exactly those students; without, the newest
 * MAX_CANDIDATES students.
 */
export async function loadStudentSummaries(ctx: MatchContext, ids?: string[]): Promise<StudentSummary[]> {
  const rows = await fetchStudentRows(ctx.db, { ids, limit: ids ? Math.max(ids.length, 1) : MAX_CANDIDATES });
  return toStudentSummaries(ctx, rows);
}

async function toStudentSummaries(ctx: MatchContext, rows: any[]): Promise<StudentSummary[]> {
  if (rows.length === 0) return [];

  // Aggregate sales performance (admin client when available so a business can see it).
  const statsClient = ctx.admin ?? ctx.db;
  const { data: salesRows } = await statsClient
    .from("sales")
    .select("student_id, amount")
    .in(
      "student_id",
      rows.map((r) => r.id),
    );
  const stats = new Map<string, { count: number; total: number }>();
  for (const s of (salesRows ?? []) as any[]) {
    const cur = stats.get(s.student_id) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(s.amount);
    stats.set(s.student_id, cur);
  }

  return rows.map((r) => {
    const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    const st = stats.get(r.id) ?? { count: 0, total: 0 };
    return {
      id: r.id,
      full_name: prof?.full_name ?? "Student",
      university: r.university,
      department: r.department,
      skills: (r.student_skills ?? []).map((x: any) => x.skill),
      interests: r.interests ?? [],
      experience: r.experience,
      avatar_url: r.avatar_url,
      rating: Number(r.rating),
      completed_opportunities: r.completed_opportunities ?? 0,
      campus_network_size: r.campus_network_size ?? 0,
      sales_count: st.count,
      earnings_total: st.total,
    } satisfies StudentSummary;
  });
}

function friendlyError(err: unknown): string {
  if (err instanceof GeminiError) return err.message;
  return "AI matching is temporarily unavailable.";
}

function rowToMatch(r: any): MatchResult {
  return {
    score: r.score,
    explanation: r.explanation,
    strengths: r.strengths ?? [],
    gaps: r.gaps ?? [],
  };
}

async function saveMatches(
  ctx: MatchContext,
  rows: {
    opportunity_id: string;
    student_id: string;
    result: MatchResult;
    input_hash: string;
  }[],
) {
  if (!ctx.admin) {
    throw new GeminiError("SUPABASE_SERVICE_ROLE_KEY is not configured, so AI results cannot be saved.");
  }
  const model = GEMINI_MODEL();
  const { error } = await ctx.admin.from("ai_matches").upsert(
    rows.map((r) => ({
      opportunity_id: r.opportunity_id,
      student_id: r.student_id,
      score: r.result.score,
      explanation: r.result.explanation,
      strengths: r.result.strengths,
      gaps: r.result.gaps,
      input_hash: r.input_hash,
      model,
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "opportunity_id,student_id" },
  );
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------
// BUSINESS SIDE: rank students for one opportunity
// ---------------------------------------------------------------------
export async function matchStudentsForOpportunity(
  ctx: MatchContext,
  opportunityId: string,
  opts: { force?: boolean; generate?: boolean } = {},
): Promise<{ opportunity: Opportunity; items: CandidateMatch[]; info: AiRunInfo }> {
  const { force = false, generate = true } = opts;

  const opportunity = await loadOpportunity(ctx.db, opportunityId);
  if (!opportunity) throw new Error("Opportunity not found");

  const { data: apps } = await ctx.db
    .from("applications")
    .select("id, student_id, status")
    .eq("opportunity_id", opportunity.id);
  const appMap = new Map<string, { id: string; status: ApplicationStatus }>(
    ((apps ?? []) as any[]).map((a) => [a.student_id, { id: a.id, status: a.status }]),
  );

  // Recent students plus every applicant (applicants may be older than the pool).
  const pool = await fetchStudentRows(ctx.db, { limit: CANDIDATE_POOL });
  const inPool = new Set(pool.map((r) => r.id));
  const missingApplicants = [...appMap.keys()].filter((id) => !inPool.has(id)).slice(0, MAX_CANDIDATES);
  const applicantRows = await fetchStudentRows(ctx.db, { ids: missingApplicants, limit: MAX_CANDIDATES });
  const shortlist = shortlistCandidates([...pool, ...applicantRows], opportunity, new Set(appMap.keys()));
  const students = await toStudentSummaries(ctx, shortlist);

  const { data: cachedRows } = await ctx.db.from("ai_matches").select("*").eq("opportunity_id", opportunity.id);
  const cache = new Map<string, any>(((cachedRows ?? []) as any[]).map((r) => [r.student_id, r]));

  const hashes = new Map(students.map((s) => [s.id, pairHash(opportunity, s)]));
  const todo = students.filter((s) => force || cache.get(s.id)?.input_hash !== hashes.get(s.id));

  const info: AiRunInfo = { source: cache.size ? "cache" : "none", model: GEMINI_MODEL() };

  if (generate && todo.length > 0) {
    try {
      const prompt =
        `OPPORTUNITY:\n${JSON.stringify(
          { ...opportunityFingerprint(opportunity), required_skills: (opportunity.opportunity_skills ?? []).map((s) => s.skill) },
          null,
          2,
        )}\n\nCANDIDATE STUDENTS (score every one against the opportunity):\n${JSON.stringify(
          todo.map((s) => ({
            id: s.id,
            university: s.university,
            department: s.department,
            skills: s.skills,
            interests: s.interests,
            experience: s.experience,
            campus_network_size: s.campus_network_size,
            completed_opportunities: s.completed_opportunities,
            sales_made: s.sales_count,
          })),
          null,
          2,
        )}`;

      const scored = await scoreBatch(prompt, todo.map((s) => s.id));
      const rows = [...scored.entries()].map(([student_id, result]) => ({
        opportunity_id: opportunity.id,
        student_id,
        result,
        input_hash: hashes.get(student_id) as string,
      }));
      await saveMatches(ctx, rows);
      for (const r of rows) {
        cache.set(r.student_id, { ...r.result, student_id: r.student_id, input_hash: r.input_hash });
      }
      info.source = todo.length === students.length ? "gemini" : "mixed";
    } catch (err) {
      console.error("[matching] students for opportunity failed:", err);
      info.error = friendlyError(err);
    }
  }

  const items: CandidateMatch[] = students.map((student) => {
    const row = cache.get(student.id);
    return {
      student,
      match: row ? rowToMatch(row) : null,
      application: appMap.get(student.id) ?? null,
    };
  });
  items.sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1));

  return { opportunity, items, info };
}

// ---------------------------------------------------------------------
// STUDENT SIDE: rank open opportunities for one student
// ---------------------------------------------------------------------
export async function recommendOpportunitiesForStudent(
  ctx: MatchContext,
  studentId: string,
  opts: { force?: boolean; generate?: boolean } = {},
): Promise<{ items: RecommendedOpportunity[]; info: AiRunInfo }> {
  const { force = false, generate = true } = opts;

  const [student] = await loadStudentSummaries(ctx, [studentId]);
  if (!student) throw new Error("Student profile not found");

  const { data: oppRows, error } = await ctx.db
    .from("opportunities")
    .select(OPP_SELECT)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(MAX_OPPORTUNITIES);
  if (error) throw new Error(error.message);
  const opportunities = ((oppRows ?? []) as any[]).map(normaliseOpportunity);

  const { data: cachedRows } = await ctx.db.from("ai_matches").select("*").eq("student_id", studentId);
  const cache = new Map<string, any>(((cachedRows ?? []) as any[]).map((r) => [r.opportunity_id, r]));

  const hashes = new Map(opportunities.map((o) => [o.id, pairHash(o, student)]));
  const todo = opportunities.filter((o) => force || cache.get(o.id)?.input_hash !== hashes.get(o.id));

  const info: AiRunInfo = { source: cache.size ? "cache" : "none", model: GEMINI_MODEL() };

  if (generate && todo.length > 0) {
    try {
      const prompt =
        `STUDENT PROFILE:\n${JSON.stringify(
          {
            university: student.university,
            department: student.department,
            skills: student.skills,
            interests: student.interests,
            experience: student.experience,
            campus_network_size: student.campus_network_size,
            completed_opportunities: student.completed_opportunities,
            sales_made: student.sales_count,
          },
          null,
          2,
        )}\n\nOPPORTUNITIES (score how well this student fits each one):\n${JSON.stringify(
          todo.map((o) => ({
            id: o.id,
            ...opportunityFingerprint(o),
            required_skills: (o.opportunity_skills ?? []).map((s) => s.skill),
          })),
          null,
          2,
        )}`;

      const scored = await scoreBatch(prompt, todo.map((o) => o.id));
      const rows = [...scored.entries()].map(([opportunity_id, result]) => ({
        opportunity_id,
        student_id: studentId,
        result,
        input_hash: hashes.get(opportunity_id) as string,
      }));
      await saveMatches(ctx, rows);
      for (const r of rows) {
        cache.set(r.opportunity_id, { ...r.result, opportunity_id: r.opportunity_id, input_hash: r.input_hash });
      }
      info.source = todo.length === opportunities.length ? "gemini" : "mixed";
    } catch (err) {
      console.error("[matching] recommendations failed:", err);
      info.error = friendlyError(err);
    }
  }

  const { data: apps } = await ctx.db
    .from("applications")
    .select("id, opportunity_id, status")
    .eq("student_id", studentId);
  const appMap = new Map<string, { id: string; status: ApplicationStatus }>(
    ((apps ?? []) as any[]).map((a) => [a.opportunity_id, { id: a.id, status: a.status }]),
  );

  const items: RecommendedOpportunity[] = opportunities.map((opportunity) => {
    const row = cache.get(opportunity.id);
    return {
      opportunity,
      match: row ? rowToMatch(row) : null,
      application: appMap.get(opportunity.id) ?? null,
    };
  });
  items.sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1));

  return { items, info };
}

/** Saved score for one student/opportunity pair (no Gemini call). */
export async function getSavedMatch(
  db: SupabaseClient,
  opportunityId: string,
  studentId: string,
): Promise<MatchResult | null> {
  const { data } = await db
    .from("ai_matches")
    .select("*")
    .eq("opportunity_id", opportunityId)
    .eq("student_id", studentId)
    .maybeSingle();
  return data ? rowToMatch(data) : null;
}
