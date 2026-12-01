/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, GraduationCap, Target, Users, Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { matchStudentsForOpportunity } from "@/lib/matching";
import { CandidateMatches } from "@/components/ai/candidate-matches";
import { completeService, recordSale, setOpportunityStatus } from "../../actions";
import { Avatar, Flash, StatusBadge } from "@/components/shared/bits";
import { CopyButton } from "@/components/shared/copy-button";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { compensationLabel, formatDate, formatNaira, opportunityTypeLabel } from "@/lib/utils";
import type { CandidateMatch } from "@/lib/types";

export default async function BusinessOpportunityDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; new?: string }>;
}) {
  const { id } = await params;
  const { ok, error, new: isNew } = await searchParams;
  const { supabase, user } = await requireRole("business");

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let result;
  try {
    result = await matchStudentsForOpportunity({ db: supabase, admin: createAdminClient() }, id, { generate: false });
  } catch {
    notFound();
  }
  const { opportunity: opp, items } = result;
  if (opp.business_id !== user.id) notFound();

  const [appsRes, salesRes] = await Promise.all([
    supabase
      .from("applications")
      .select("id, status, referral_code, student_id, student_profiles(university, profiles(full_name))")
      .eq("opportunity_id", id)
      .in("status", ["accepted", "completed"]),
    supabase.from("sales").select("application_id, amount").eq("opportunity_id", id),
  ]);

  const stats = new Map<string, { count: number; total: number }>();
  for (const s of (salesRes.data ?? []) as any[]) {
    const cur = stats.get(s.application_id) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(s.amount);
    stats.set(s.application_id, cur);
  }
  const team = ((appsRes.data ?? []) as any[]).map((a) => {
    const sp = Array.isArray(a.student_profiles) ? a.student_profiles[0] : a.student_profiles;
    const pr = Array.isArray(sp?.profiles) ? sp.profiles[0] : sp?.profiles;
    return { ...a, name: (pr?.full_name as string) ?? "Student", university: sp?.university as string | undefined };
  });

  const skills = (opp.opportunity_skills ?? []).map((s) => s.skill);
  const here = `/business/opportunities/${id}`;
  const initialItems: CandidateMatch[] = items;

  return (
    <>
      <Link href="/business/opportunities" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-white">
        <ArrowLeft className="h-4 w-4" /> All opportunities
      </Link>

      {isNew ? (
        <Flash tone="success">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> Opportunity published and live in the student marketplace. AI is matching students now.
          </span>
        </Flash>
      ) : null}
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      <section className="surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={opp.type === "sales" ? "brand" : "info"}>{opportunityTypeLabel(opp.type)}</Badge>
              <Badge tone={opp.status === "open" ? "brand" : "neutral"}>{opp.status === "open" ? "Open" : "Closed"}</Badge>
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight">{opp.title}</h1>
          </div>
          <form action={setOpportunityStatus}>
            <input type="hidden" name="opportunityId" value={opp.id} />
            <input type="hidden" name="status" value={opp.status === "open" ? "closed" : "open"} />
            <input type="hidden" name="returnTo" value={here} />
            <SubmitButton variant="outline" size="sm" pendingText="…">
              {opp.status === "open" ? "Close opportunity" : "Reopen opportunity"}
            </SubmitButton>
          </form>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Info icon={<Wallet className="h-4 w-4" />} label="Compensation" value={compensationLabel(opp.compensation_type, opp.compensation_amount)} />
          <Info icon={<Users className="h-4 w-4" />} label="Students needed" value={String(opp.target_students)} />
          <Info icon={<GraduationCap className="h-4 w-4" />} label="Campus" value={opp.university ?? "Any"} />
          <Info icon={<CalendarDays className="h-4 w-4" />} label="Deadline" value={formatDate(opp.deadline)} />
          {opp.product ? <Info icon={<Target className="h-4 w-4" />} label="Product" value={opp.product} /> : null}
        </div>
        {opp.description ? <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-white/70">{opp.description}</p> : null}
        {skills.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <Badge key={s} tone="brand">
                {s}
              </Badge>
            ))}
          </div>
        ) : null}
      </section>

      <div className="mt-8">
        <CandidateMatches opportunityId={opp.id} initialItems={initialItems} isNew={Boolean(isNew)} returnTo={here} />
      </div>

      <section className="surface mt-8 p-6">
        <h2 className="font-display text-xl font-bold">
          {opp.type === "sales" ? "Selected ambassadors & sales" : "Selected students"}{" "}
          <span className="text-base font-medium text-muted">
            ({team.length}/{opp.target_students})
          </span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          {opp.type === "sales"
            ? "Record each successful sale made with a student’s referral code. Tracking only; no real payments are processed."
            : "Mark the project complete when the work is delivered. The payout is logged in the student’s earnings."}
        </p>

        {team.length === 0 ? (
          <p className="mt-5 rounded-xl bg-white/5 px-4 py-8 text-center text-sm text-muted">
            No students selected yet. Accept an applicant from the AI list above.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {team.map((m) => {
              const st = stats.get(m.id) ?? { count: 0, total: 0 };
              return (
                <div key={m.id} className="surface-soft flex flex-wrap items-center gap-4 p-4">
                  <Avatar name={m.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-xs text-muted">{m.university ?? ""}</p>
                  </div>
                  <StatusBadge status={m.status} />

                  {opp.type === "sales" ? (
                    <>
                      {m.referral_code ? (
                        <div className="flex items-center gap-2">
                          <code className="rounded-lg bg-navy-950 px-3 py-1.5 font-mono text-sm font-bold text-brand">{m.referral_code}</code>
                          <CopyButton value={m.referral_code} />
                        </div>
                      ) : null}
                      <div className="text-right">
                        <p className="text-sm font-semibold">{st.count} sales</p>
                        <p className="text-xs text-brand">{formatNaira(st.total)}</p>
                      </div>
                      <form action={recordSale} className="flex items-center gap-2">
                        <input type="hidden" name="applicationId" value={m.id} />
                        <input type="hidden" name="returnTo" value={here} />
                        <input
                          name="quantity"
                          type="number"
                          min={1}
                          max={100}
                          defaultValue={1}
                          aria-label="Number of sales"
                          className="h-9 w-16 rounded-lg border border-white/10 bg-navy-950/60 px-2 text-center text-sm"
                        />
                        <SubmitButton size="sm" pendingText="Recording…">
                          Record sale
                        </SubmitButton>
                      </form>
                    </>
                  ) : m.status === "accepted" ? (
                    <form action={completeService}>
                      <input type="hidden" name="applicationId" value={m.id} />
                      <input type="hidden" name="returnTo" value={here} />
                      <SubmitButton size="sm" pendingText="Completing…">
                        Mark completed &amp; pay {formatNaira(opp.compensation_amount)}
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="text-sm font-semibold text-brand">{formatNaira(opp.compensation_amount)} paid</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="surface-soft flex items-start gap-3 p-3.5">
      <span className="mt-0.5 text-brand">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p className="mt-0.5 text-sm font-semibold">{value}</p>
      </div>
    </div>
  );
}
