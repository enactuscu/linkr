/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Tests for the AI matching engine WITHOUT any external credentials.
 *   - Supabase is replaced by a tiny in-memory fake.
 *   - The Gemini HTTP endpoint is mocked at the `fetch` level, so the real @google/genai SDK
 *     builds the real request and parses a real-shaped response.
 *
 * Run with:  npm run test:matching
 */
import assert from "node:assert/strict";
import { matchStudentsForOpportunity, recommendOpportunitiesForStudent } from "../src/lib/matching";

process.env.GEMINI_API_KEY = "test-key-not-real";
process.env.GEMINI_MODEL = "gemini-test-model";

// ---------------------------------------------------------------------------
// Fake Supabase
// ---------------------------------------------------------------------------
type Row = Record<string, any>;
class FakeDb {
  tables: Record<string, Row[]> = {};
  from(table: string) {
    return new FakeQuery(this, table);
  }
}
class FakeQuery implements PromiseLike<{ data: any; error: any }> {
  private filters: ((r: Row) => boolean)[] = [];
  private lim = Infinity;
  private ord: { col: string; asc: boolean } | null = null;
  private single = false;
  private upsertRows: Row[] | null = null;
  private onConflict: string[] = [];
  constructor(private db: FakeDb, private table: string) {}
  select(_cols?: string, _opts?: any) { return this; }
  eq(col: string, val: any) { this.filters.push((r) => r[col] === val); return this; }
  in(col: string, vals: any[]) { this.filters.push((r) => vals.includes(r[col])); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.ord = { col, asc: o?.ascending !== false }; return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.single = true; return this; }
  upsert(rows: Row[], o: { onConflict: string }) { this.upsertRows = rows; this.onConflict = o.onConflict.split(","); return this; }
  then<T1 = any, T2 = never>(res?: any, rej?: any): Promise<T1 | T2> {
    return Promise.resolve(this.run()).then(res, rej);
  }
  private run() {
    const rows = (this.db.tables[this.table] ??= []);
    if (this.upsertRows) {
      for (const r of this.upsertRows) {
        const i = rows.findIndex((x) => this.onConflict.every((c) => x[c] === r[c]));
        if (i >= 0) rows[i] = { ...rows[i], ...r };
        else rows.push({ ...r });
      }
      return { data: null, error: null };
    }
    let out = rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.ord) {
      const { col, asc } = this.ord;
      out = [...out].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (asc ? 1 : -1));
    }
    out = out.slice(0, this.lim);
    return { data: this.single ? out[0] ?? null : out, error: null };
  }
}
const asClient = (db: FakeDb) => db as any;

// ---------------------------------------------------------------------------
// Mock Gemini (fetch level)
// ---------------------------------------------------------------------------
let geminiCalls: { model: string; prompt: string; ids: string[] }[] = [];
let geminiMode: "ok" | "http500" | "badjson" | "outofrange" | "partial" = "ok";
const SCORES: Record<string, number> = {};
const realFetch = globalThis.fetch;

globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(typeof input === "string" ? input : input.url ?? input);
  if (!url.includes("generativelanguage.googleapis.com")) return realFetch(input, init);

  const body = JSON.parse(init?.body ?? "{}");
  const prompt: string = body.contents?.[0]?.parts?.[0]?.text ?? "";
  const ids = [...prompt.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]);
  const model = url.split("/models/")[1]?.split(":")[0] ?? "";
  geminiCalls.push({ model, prompt, ids });

  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

  if (geminiMode === "http500") return json({ error: { code: 500, message: "boom", status: "INTERNAL" } }, 500);

  let text: string;
  if (geminiMode === "badjson") {
    text = "this is not json";
  } else {
    let useIds = ids;
    if (geminiMode === "partial") useIds = ids.slice(0, 1);
    text = JSON.stringify({
      matches: useIds.map((id) => ({
        id,
        score: geminiMode === "outofrange" ? (id.endsWith("1") ? 150 : -5) : SCORES[id] ?? 50,
        explanation: `Because of ${id}`,
        strengths: ["Sales", "Marketing", "Networking", "Extra that should be trimmed"],
        gaps: ["Gap A", "Gap B", "Gap C"],
      })),
    });
  }
  return json({
    candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP", index: 0 }],
    usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
  });
}) as typeof fetch;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
const OPP = "00000000-0000-0000-0000-0000000000a1";
const S1 = "00000000-0000-0000-0000-0000000000b1"; // Emmanuel
const S2 = "00000000-0000-0000-0000-0000000000b2"; // Sarah
const S3 = "00000000-0000-0000-0000-0000000000b3"; // Daniel
SCORES[S1] = 94;
SCORES[S2] = 91;
SCORES[S3] = 87;
SCORES[OPP] = 94;

function makeDb() {
  const db = new FakeDb();
  const student = (id: string, name: string, skills: string[], extra: Row = {}) => ({
    id,
    university: "Covenant University",
    department: "Business",
    interests: ["Beauty"],
    experience: "Campus sales",
    avatar_url: null,
    rating: 4.8,
    completed_opportunities: 2,
    campus_network_size: 1000,
    created_at: "2026-01-01T00:00:00Z",
    profiles: { full_name: name },
    student_skills: skills.map((skill) => ({ skill })),
    ...extra,
  });
  db.tables.student_profiles = [
    student(S3, "Daniel Bello", ["Design"], { created_at: "2026-01-03T00:00:00Z" }),
    student(S1, "Emmanuel Adeyemi", ["Sales", "Marketing"], { created_at: "2026-01-01T00:00:00Z" }),
    student(S2, "Sarah Okafor", ["Marketing"], { created_at: "2026-01-02T00:00:00Z" }),
  ];
  db.tables.opportunities = [
    {
      id: OPP,
      business_id: "biz1",
      type: "sales",
      title: "GlowSkin Campus Ambassador",
      description: "Promote the kit",
      university: "Covenant University",
      product: "Kit",
      preferred_experience: "Sales",
      target_audience: "Students",
      compensation_type: "commission",
      compensation_amount: "2000",
      target_students: 25,
      deadline: null,
      status: "open",
      created_at: "2026-02-01T00:00:00Z",
      business_profiles: { business_name: "GlowSkin", industry: "Beauty", logo_url: null, rating: 4.8 },
      opportunity_skills: [{ skill: "Sales" }, { skill: "Marketing" }],
    },
  ];
  db.tables.sales = [
    { student_id: S1, amount: 2000 },
    { student_id: S1, amount: 2000 },
  ];
  db.tables.ai_matches = [];
  db.tables.applications = [{ id: "app1", opportunity_id: OPP, student_id: S1, status: "pending" }];
  return db;
}

// ---------------------------------------------------------------------------
// Tiny test runner
// ---------------------------------------------------------------------------
let passed = 0;
let failed = 0;
async function test(name: string, fn: () => Promise<void>) {
  geminiCalls = [];
  geminiMode = "ok";
  try {
    await fn();
    passed++;
    console.log("  ✓ " + name);
  } catch (e: any) {
    failed++;
    console.log("  ✗ " + name + "\n      " + (e?.message ?? e));
  }
}

async function main() {
  console.log("AI matching engine");

  // ---------- business side ----------
  const db = makeDb();
  const ctx = { db: asClient(db), admin: asClient(db) };

  await test("first run calls Gemini once and scores every student", async () => {
    const r = await matchStudentsForOpportunity(ctx, OPP);
    assert.equal(geminiCalls.length, 1, "one batched Gemini call");
    assert.equal(geminiCalls[0].model, "gemini-test-model", "uses GEMINI_MODEL");
    assert.deepEqual(new Set(geminiCalls[0].ids), new Set([S1, S2, S3]));
    assert.equal(r.info.source, "gemini");
    assert.equal(r.info.error, undefined);
    assert.equal(db.tables.ai_matches.length, 3, "results saved to ai_matches");
  });

  await test("results are ranked best-first with reasons", async () => {
    const r = await matchStudentsForOpportunity(ctx, OPP);
    assert.deepEqual(r.items.map((i) => i.student.full_name.split(" ")[0]), ["Emmanuel", "Sarah", "Daniel"]);
    assert.deepEqual(r.items.map((i) => i.match?.score), [94, 91, 87]);
    assert.match(r.items[0].match!.explanation, /Because of/);
  });

  await test("strengths are trimmed to 3 and gaps to 2", async () => {
    const r = await matchStudentsForOpportunity(ctx, OPP);
    assert.equal(r.items[0].match!.strengths.length, 3);
    assert.equal(r.items[0].match!.gaps.length, 2);
  });

  await test("application status and student stats are attached", async () => {
    const r = await matchStudentsForOpportunity(ctx, OPP);
    const emm = r.items.find((i) => i.student.id === S1)!;
    assert.equal(emm.application?.status, "pending");
    assert.equal(emm.student.sales_count, 2);
    assert.equal(emm.student.earnings_total, 4000);
    assert.equal(r.items.find((i) => i.student.id === S2)!.application, null);
    assert.equal(r.opportunity.compensation_amount, 2000, "numeric string is converted to a number");
  });

  await test("second run uses the cache: no Gemini call", async () => {
    const r = await matchStudentsForOpportunity(ctx, OPP);
    assert.equal(geminiCalls.length, 0);
    assert.equal(r.info.source, "cache");
    assert.equal(r.items.length, 3);
  });

  await test("generate:false never calls Gemini, even with nothing cached", async () => {
    const fresh = makeDb();
    const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: asClient(fresh) }, OPP, { generate: false });
    assert.equal(geminiCalls.length, 0);
    assert.equal(r.items.length, 3);
    assert.ok(r.items.every((i) => i.match === null));
  });

  await test("changing a student's profile re-scores ONLY that student", async () => {
    db.tables.student_profiles.find((s) => s.id === S2)!.student_skills.push({ skill: "Sales" });
    const r = await matchStudentsForOpportunity(ctx, OPP);
    assert.equal(geminiCalls.length, 1);
    assert.deepEqual(geminiCalls[0].ids.filter((id) => id.startsWith("0000")), [S2]);
    assert.equal(r.info.source, "mixed");
  });

  await test("force:true re-scores everyone", async () => {
    await matchStudentsForOpportunity(ctx, OPP, { force: true });
    assert.equal(geminiCalls.length, 1);
    assert.equal(new Set(geminiCalls[0].ids).size, 3);
  });

  await test("a new sale changes the hash, so the student is re-scored", async () => {
    db.tables.sales.push({ student_id: S3, amount: 2000 });
    await matchStudentsForOpportunity(ctx, OPP);
    assert.equal(geminiCalls.length, 1);
    assert.ok(geminiCalls[0].ids.includes(S3) && !geminiCalls[0].ids.includes(S1));
  });

  await test("Gemini HTTP 500: no crash, saved results still returned, friendly error set", async () => {
    geminiMode = "http500";
    const r = await matchStudentsForOpportunity(ctx, OPP, { force: true });
    assert.ok(r.info.error, "error message present");
    assert.equal(r.items.length, 3);
    assert.ok(r.items.every((i) => i.match), "cached scores are still shown");
    assert.ok(geminiCalls.length >= 1);
  });

  await test("Gemini returns invalid JSON: handled gracefully", async () => {
    geminiMode = "badjson";
    const r = await matchStudentsForOpportunity(ctx, OPP, { force: true });
    assert.ok(r.info.error);
    assert.equal(r.items.length, 3);
  });

  await test("out-of-range scores are clamped to 0-100", async () => {
    const fresh = makeDb();
    geminiMode = "outofrange";
    SCORES[S1] = 94;
    const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: asClient(fresh) }, OPP);
    const scores = r.items.map((i) => i.match!.score);
    assert.ok(scores.every((s) => s >= 0 && s <= 100), JSON.stringify(scores));
    assert.ok(scores.includes(100) && scores.includes(0));
  });

  await test("Gemini skips a candidate: that student shows as 'not scored'", async () => {
    const fresh = makeDb();
    geminiMode = "partial";
    const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: asClient(fresh) }, OPP);
    assert.equal(r.items.filter((i) => i.match).length, 1);
    assert.equal(r.items.filter((i) => !i.match).length, 2);
    assert.ok(r.items[0].match, "scored candidates are listed first");
  });

  await test("missing service-role client: friendly error, page data still returned", async () => {
    const fresh = makeDb();
    const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: null }, OPP);
    assert.match(r.info.error ?? "", /SERVICE_ROLE_KEY/);
    assert.equal(r.items.length, 3);
  });

  await test("missing GEMINI_API_KEY: friendly error, no network call, no crash", async () => {
    const saved = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "YOUR-GEMINI-API-KEY"; // the .env.example placeholder
    try {
      const fresh = makeDb();
      const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: asClient(fresh) }, OPP);
      assert.match(r.info.error ?? "", /GEMINI_API_KEY/);
      assert.equal(geminiCalls.length, 0);
      assert.equal(r.items.length, 3);
    } finally {
      process.env.GEMINI_API_KEY = saved;
    }
  });

  await test("with many students: applicants and skill matches are shortlisted, capped at 30", async () => {
    const fresh = makeDb();
    // 40 newer students with no matching skills at another university.
    for (let i = 0; i < 40; i++) {
      fresh.tables.student_profiles.push({
        ...fresh.tables.student_profiles[0],
        id: `filler-${i}`,
        university: "Other University",
        created_at: `2026-06-${String((i % 28) + 1).padStart(2, "0")}T00:00:00Z`,
        profiles: { full_name: `Filler ${i}` },
        student_skills: [{ skill: "Cooking" }],
      });
    }
    const r = await matchStudentsForOpportunity({ db: asClient(fresh), admin: asClient(fresh) }, OPP);
    assert.equal(geminiCalls.length, 1);
    assert.equal(geminiCalls[0].ids.filter((id) => id.startsWith("0000") || id.startsWith("filler")).length, 30);
    assert.ok(geminiCalls[0].ids.includes(S1), "oldest student is included because they applied");
    assert.ok(geminiCalls[0].ids.includes(S2), "skill match is included despite being older");
    assert.equal(r.items.length, 30);
  });

  await test("unknown opportunity id throws a clear error", async () => {
    await assert.rejects(() => matchStudentsForOpportunity(ctx, "00000000-0000-0000-0000-00000000ffff"), /not found/i);
  });

  // ---------- student side ----------
  console.log("\nStudent recommendations");
  const sdb = makeDb();
  const sctx = { db: asClient(sdb), admin: asClient(sdb) };
  geminiMode = "ok";

  await test("recommends open opportunities with a score and explanation", async () => {
    const r = await recommendOpportunitiesForStudent(sctx, S1);
    assert.equal(geminiCalls.length, 1);
    assert.equal(r.items.length, 1);
    assert.equal(r.items[0].match?.score, 94);
    assert.equal(r.items[0].application?.status, "pending");
    assert.equal(r.items[0].opportunity.business_profiles?.business_name, "GlowSkin");
  });

  await test("recommendations are cached too", async () => {
    const r = await recommendOpportunitiesForStudent(sctx, S1);
    assert.equal(geminiCalls.length, 0);
    assert.equal(r.info.source, "cache");
  });

  await test("closed opportunities are not recommended", async () => {
    sdb.tables.opportunities[0].status = "closed";
    const r = await recommendOpportunitiesForStudent(sctx, S1);
    assert.equal(r.items.length, 0);
    sdb.tables.opportunities[0].status = "open";
  });

  await test("a newly posted opportunity is scored without re-scoring the old one", async () => {
    sdb.tables.opportunities.push({
      ...sdb.tables.opportunities[0],
      id: "00000000-0000-0000-0000-0000000000a2",
      title: "Junior Web Developer",
      type: "service",
      created_at: "2026-03-01T00:00:00Z",
      opportunity_skills: [{ skill: "React" }],
    });
    const r = await recommendOpportunitiesForStudent(sctx, S1);
    assert.equal(geminiCalls.length, 1);
    assert.deepEqual(geminiCalls[0].ids.filter((id) => id.startsWith("0000")), ["00000000-0000-0000-0000-0000000000a2"]);
    assert.equal(r.items.length, 2);
  });

  await test("Gemini failure on the student side degrades gracefully", async () => {
    geminiMode = "http500";
    const r = await recommendOpportunitiesForStudent(sctx, S1, { force: true });
    assert.ok(r.info.error);
    assert.equal(r.items.length, 2);
    assert.ok(r.items.every((i) => i.match));
  });

  await test("unknown student throws a clear error", async () => {
    await assert.rejects(() => recommendOpportunitiesForStudent(sctx, "00000000-0000-0000-0000-00000000ffff"), /not found/i);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  globalThis.fetch = realFetch;
  process.exit(failed ? 1 : 0);
}

main();
