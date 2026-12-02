/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * LINKR demo seed.   Run with:  npm run seed
 *
 * Creates (or refreshes) the demo accounts, profiles, opportunities, applications and
 * sales used in the hackathon demo. If GEMINI_API_KEY is set it also asks Gemini to score
 * every student against every open opportunity and saves the results, so the demo is
 * instant and reliable.
 *
 * Requires in .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  (and DEMO_USER_PASSWORD, GEMINI_API_KEY)
 *
 * Re-running is safe: demo accounts are reused and the demo businesses' opportunities are
 * recreated from scratch (this resets their applications, sales and earnings).
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminConfigured, geminiConfigured } from "../src/lib/supabase/env";
import { DEMO_ACCOUNTS, demoPassword, type DemoKey } from "../src/lib/demo";
import { matchStudentsForOpportunity } from "../src/lib/matching";

const PRIMARY_UNIVERSITY = "Covenant University";

const BUSINESSES: Record<string, { industry: string; location: string; description: string; rating: number }> = {
  glowskin: {
    industry: "Beauty & skincare",
    location: "Lagos, Nigeria",
    description: "GlowSkin makes affordable, dermatologist-tested skincare kits for young people across Nigeria.",
    rating: 4.8,
  },
  campusbites: {
    industry: "Food & beverage",
    location: "Ota, Ogun State",
    description: "CampusBites delivers fresh student-friendly meals and meal plans to university campuses.",
    rating: 4.6,
  },
  technova: {
    industry: "Software & technology",
    location: "Lagos, Nigeria",
    description: "TechNova builds web and mobile products for small businesses and sells student-priced tech accessories.",
    rating: 4.7,
  },
};

const STUDENTS: Record<
  string,
  {
    university: string;
    department: string;
    skills: string[];
    interests: string[];
    experience: string;
    network: number;
    completed: number;
    rating: number;
  }
> = {
  emmanuel: {
    university: PRIMARY_UNIVERSITY,
    department: "Business Administration",
    skills: ["Sales", "Marketing", "Social Media", "Networking", "Copywriting"],
    interests: ["Beauty", "Fashion", "Entrepreneurship"],
    experience:
      "Two years of campus sales: ran a thrift-fashion pop-up and promoted merchandise for Freshers' Week. Marketing intern at a Lagos digital agency. Active in three campus WhatsApp communities and the Entrepreneurship Society.",
    network: 1800,
    completed: 3,
    rating: 4.9,
  },
  sarah: {
    university: PRIMARY_UNIVERSITY,
    department: "Mass Communication",
    skills: ["Marketing", "Content Creation", "Social Media", "Photography", "Copywriting"],
    interests: ["Beauty", "Lifestyle", "Media"],
    experience:
      "Runs a lifestyle page with about 4,000 followers and leads the campus media team. Has created content for two small brands. No direct commission-sales experience yet.",
    network: 1500,
    completed: 2,
    rating: 4.8,
  },
  daniel: {
    university: PRIMARY_UNIVERSITY,
    department: "Computer Science",
    skills: ["Graphic Design", "Social Media", "UI/UX", "React", "Marketing"],
    interests: ["Design", "Technology", "Gaming"],
    experience:
      "Designs posters and social graphics for campus events and has built two small React projects. Has promoted student events online but has not run a sales campaign.",
    network: 700,
    completed: 1,
    rating: 4.5,
  },
  grace: {
    university: "University of Lagos",
    department: "Accounting",
    skills: ["Sales", "Customer Service", "Excel", "Event Planning"],
    interests: ["Food", "Finance", "Events"],
    experience:
      "Part-time sales assistant at a campus bookshop and organiser of the Accounting Students' Fair. Comfortable with direct customer conversations.",
    network: 900,
    completed: 2,
    rating: 4.6,
  },
  tobi: {
    university: PRIMARY_UNIVERSITY,
    department: "Software Engineering",
    skills: ["React", "Next.js", "TypeScript", "UI/UX", "E-commerce", "Node.js"],
    interests: ["Web development", "Startups", "Open source"],
    experience:
      "Built an e-commerce storefront for a campus tailor and two internal tools for a student startup. Contributes to open-source React libraries.",
    network: 450,
    completed: 4,
    rating: 4.9,
  },
  amaka: {
    university: "Babcock University",
    department: "Marketing",
    skills: ["Marketing", "Social Media", "Brand Strategy", "Sales", "Content Creation"],
    interests: ["Beauty", "Branding", "Events"],
    experience:
      "Brand ambassador for a Babcock campus festival and social media coordinator for the Marketing Students' Association. Based on a different campus from the demo campaigns.",
    network: 1200,
    completed: 2,
    rating: 4.7,
  },
};

interface OppSeed {
  business: DemoKey;
  type: "sales" | "service";
  title: string;
  description: string;
  university: string;
  product?: string;
  preferred_experience: string;
  target_audience?: string;
  compensation_amount: number;
  target_students: number;
  daysToDeadline: number;
  skills: string[];
}

const OPPORTUNITIES: OppSeed[] = [
  {
    business: "campusbites",
    type: "sales",
    title: "Campus Sales Representative",
    description:
      "Sell CampusBites weekly meal plans to students on campus. Share your referral code in hostels, classes and group chats and earn commission on each plan sold.",
    university: PRIMARY_UNIVERSITY,
    product: "CampusBites Weekly Meal Plan",
    preferred_experience: "Any previous selling, event or customer-facing experience.",
    target_audience: "Hostel residents and off-campus students",
    compensation_amount: 2000,
    target_students: 15,
    daysToDeadline: 21,
    skills: ["Sales", "Networking", "Customer Service"],
  },
  {
    business: "technova",
    type: "sales",
    title: "Campus Brand Ambassador",
    description:
      "Represent TechNova on campus and promote student-priced laptop and phone accessories to your classmates, hostels and societies.",
    university: PRIMARY_UNIVERSITY,
    product: "TechNova Student Accessories Bundle",
    preferred_experience: "Interest in technology; marketing or sales experience is a plus.",
    target_audience: "First-year to final-year students who use laptops daily",
    compensation_amount: 2500,
    target_students: 20,
    daysToDeadline: 30,
    skills: ["Marketing", "Sales", "Social Media"],
  },
  {
    business: "glowskin",
    type: "service",
    title: "Campus Social Media Campaign",
    description:
      "Plan and run a 4-week Instagram and TikTok campaign that introduces GlowSkin to university students, including a content calendar and weekly reporting.",
    university: PRIMARY_UNIVERSITY,
    preferred_experience: "Portfolio of social media content; photography or video editing is a plus.",
    target_audience: "Students aged 18-25 interested in skincare",
    compensation_amount: 50000,
    target_students: 2,
    daysToDeadline: 25,
    skills: ["Social Media", "Content Creation", "Photography", "Copywriting"],
  },
  {
    business: "technova",
    type: "service",
    title: "Junior Web Developer",
    description:
      "Join TechNova's team for a 6-week project building customer-facing pages for a small-business client, working in React and TypeScript with a senior developer.",
    university: PRIMARY_UNIVERSITY,
    preferred_experience: "Two or more React projects you can show.",
    compensation_amount: 150000,
    target_students: 1,
    daysToDeadline: 28,
    skills: ["React", "TypeScript", "UI/UX"],
  },
  {
    business: "glowskin",
    type: "service",
    title: "Build an e-commerce website",
    description:
      "Design and build a modern, mobile-friendly online store for GlowSkin with product pages, a cart and a checkout flow.",
    university: PRIMARY_UNIVERSITY,
    preferred_experience: "Previous e-commerce or storefront project.",
    compensation_amount: 200000,
    target_students: 1,
    daysToDeadline: 35,
    skills: ["React", "UI/UX", "E-commerce"],
  },
];

const log = (m: string) => console.log(m);
const fail = (m: string): never => {
  console.error("\n✖ " + m + "\n");
  process.exit(1);
};

async function findUserId(admin: SupabaseClient, email: string): Promise<string | null> {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (data.users.length < 200) break;
  }
  return null;
}

async function main() {
  if (!adminConfigured()) {
    fail(
      "Missing Supabase credentials. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local (see .env.example).",
    );
  }
  const password: string =
    demoPassword() ?? fail("Set DEMO_USER_PASSWORD in .env.local (the shared password for the demo accounts).");
  if (password.length < 8) fail("DEMO_USER_PASSWORD must be at least 8 characters.");

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL as string, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Sanity check that the migrations have been run.
  const probe = await admin.from("profiles").select("id", { head: true, count: "exact" });
  if (probe.error) {
    fail(`Could not read the "profiles" table: ${probe.error.message}\nRun the SQL files in supabase/migrations first (see README).`);
  }

  // ---- 1. Users ---------------------------------------------------------
  log("\n1/5  Creating demo accounts…");
  const ids = new Map<DemoKey, string>();
  for (const acct of DEMO_ACCOUNTS) {
    const meta: Record<string, string> = { role: acct.role, full_name: acct.name };
    if (acct.role === "student") meta.university = STUDENTS[acct.key].university;
    else meta.business_name = acct.name;

    let id = await findUserId(admin, acct.email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email: acct.email,
        password,
        email_confirm: true,
        user_metadata: meta,
      });
      if (error || !data.user) fail(`Could not create ${acct.email}: ${error?.message}`);
      id = data.user!.id;
      log(`     + ${acct.email}`);
    } else {
      // keep the password in sync with DEMO_USER_PASSWORD
      await admin.auth.admin.updateUserById(id, { password, email_confirm: true, user_metadata: meta });
      log(`     = ${acct.email} (already existed)`);
    }
    ids.set(acct.key, id);
  }
  const idOf = (k: DemoKey) => ids.get(k) as string;

  // ---- 2. Profiles ------------------------------------------------------
  log("2/5  Filling in profiles…");
  for (const acct of DEMO_ACCOUNTS) {
    const id = idOf(acct.key);
    await admin.from("profiles").upsert({ id, role: acct.role, full_name: acct.name });

    if (acct.role === "business") {
      const b = BUSINESSES[acct.key];
      const { error } = await admin.from("business_profiles").upsert({
        id,
        business_name: acct.name,
        industry: b.industry,
        location: b.location,
        description: b.description,
        rating: b.rating,
      });
      if (error) fail(`business_profiles: ${error.message}`);
    } else {
      const s = STUDENTS[acct.key];
      const { error } = await admin.from("student_profiles").upsert({
        id,
        university: s.university,
        department: s.department,
        interests: s.interests,
        experience: s.experience,
        campus_network_size: s.network,
        completed_opportunities: s.completed,
        rating: s.rating,
      });
      if (error) fail(`student_profiles: ${error.message}`);
      await admin.from("student_skills").delete().eq("student_id", id);
      const { error: e2 } = await admin.from("student_skills").insert(s.skills.map((skill) => ({ student_id: id, skill })));
      if (e2) fail(`student_skills: ${e2.message}`);
    }
  }

  // ---- 3. Opportunities (reset) -----------------------------------------
  log("3/5  Creating opportunities…");
  const businessIds = DEMO_ACCOUNTS.filter((a) => a.role === "business").map((a) => idOf(a.key));
  const { error: delErr } = await admin.from("opportunities").delete().in("business_id", businessIds);
  if (delErr) fail(`Could not reset opportunities: ${delErr.message}`);

  const oppIds = new Map<string, string>();
  for (const o of OPPORTUNITIES) {
    const deadline = new Date(Date.now() + o.daysToDeadline * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await admin
      .from("opportunities")
      .insert({
        business_id: idOf(o.business),
        type: o.type,
        title: o.title,
        description: o.description,
        university: o.university,
        product: o.product ?? null,
        preferred_experience: o.preferred_experience,
        target_audience: o.target_audience ?? null,
        compensation_type: o.type === "sales" ? "commission" : "fixed",
        compensation_amount: o.compensation_amount,
        target_students: o.target_students,
        deadline,
        status: "open",
      })
      .select("id")
      .single();
    if (error || !data) return fail(`Could not create "${o.title}": ${error?.message}`);
    oppIds.set(o.title, data.id);
    await admin.from("opportunity_skills").insert(o.skills.map((skill) => ({ opportunity_id: data.id, skill })));
    log(`     + ${o.title} (${o.business})`);
  }

  // ---- 4. Applications and sales ---------------------------------------
  log("4/5  Adding applications, accepted ambassadors and sales history…");
  const rep = oppIds.get("Campus Sales Representative") as string;
  const ambassador = oppIds.get("Campus Brand Ambassador") as string;
  const social = oppIds.get("Campus Social Media Campaign") as string;
  const junior = oppIds.get("Junior Web Developer") as string;

  async function apply(
    opportunity_id: string,
    student: DemoKey,
    status: "pending" | "accepted",
    extra: { referral_code?: string; message?: string } = {},
  ) {
    const { data, error } = await admin
      .from("applications")
      .insert({ opportunity_id, student_id: idOf(student), status, message: extra.message ?? null, referral_code: extra.referral_code ?? null })
      .select("id")
      .single();
    if (error || !data) return fail(`application (${student}): ${error?.message}`);
    return data.id as string;
  }

  // NOTE: the plain code LINKR-EMMANUEL is left free on purpose, so that during the live demo the
  // new GlowSkin campaign issues exactly that code to Emmanuel.
  const emmRep = await apply(rep, "emmanuel", "accepted", { referral_code: "CBITES-EMMANUEL", message: "Happy to promote meal plans in my hostel and class groups." });
  await apply(ambassador, "emmanuel", "accepted", { referral_code: "TNOVA-EMMANUEL", message: "I have a big campus network and love tech." });
  const graceRep = await apply(rep, "grace", "accepted", { referral_code: "CBITES-GRACE" });
  await apply(social, "sarah", "pending", { message: "I run a lifestyle page and would love to create content for GlowSkin." });
  await apply(social, "daniel", "pending", { message: "I can design the campaign graphics and manage posting." });
  await apply(junior, "tobi", "pending", { message: "I have built several React and e-commerce projects." });

  async function addSales(applicationId: string, student: DemoKey, count: number, amount: number, opportunityId: string) {
    for (let i = 0; i < count; i++) {
      const when = new Date(Date.now() - (count - i) * 2 * 86_400_000).toISOString();
      const { data: sale, error } = await admin
        .from("sales")
        .insert({ application_id: applicationId, opportunity_id: opportunityId, student_id: idOf(student), amount, recorded_at: when })
        .select("id")
        .single();
      if (error || !sale) return fail(`sale: ${error?.message}`);
      const { error: e2 } = await admin.from("earnings").insert({
        student_id: idOf(student),
        opportunity_id: opportunityId,
        application_id: applicationId,
        sale_id: sale.id,
        amount,
        kind: "commission",
        created_at: when,
      });
      if (e2) fail(`earning: ${e2.message}`);
    }
  }
  await addSales(emmRep, "emmanuel", 8, 2000, rep); // 8 sales x N2,000 = N16,000
  await addSales(graceRep, "grace", 3, 2000, rep);

  // ---- 5. Gemini scoring -------------------------------------------------
  log("5/5  Scoring students with Gemini…");
  if (!geminiConfigured()) {
    log("     (skipped: GEMINI_API_KEY is not set. Scores will be generated live the first time they are needed.)");
  } else {
    for (const [title, id] of oppIds) {
      const res = await matchStudentsForOpportunity({ db: admin, admin }, id, { force: true });
      if (res.info.error) {
        log(`     ! ${title}: ${res.info.error}`);
        continue;
      }
      const top = res.items
        .filter((i) => i.match)
        .slice(0, 3)
        .map((i) => `${i.student.full_name.split(" ")[0]} ${i.match!.score}%`)
        .join(", ");
      log(`     ✓ ${title}: ${top}`);
    }
  }

  log("\n✔ Seed complete.\n");
  log("Demo logins (password: " + password + ")");
  for (const a of DEMO_ACCOUNTS) log(`   ${a.role.padEnd(8)} ${a.email}`);
  log("\nStart the app with `npm run dev` and use the one-click Demo login buttons on /login.\n");
}

main().catch((err) => {
  console.error("\n✖ Seed failed:", err?.message ?? err);
  process.exit(1);
});
