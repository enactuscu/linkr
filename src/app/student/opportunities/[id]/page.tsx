/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, GraduationCap, Target, Users, Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getSavedMatch, loadOpportunity } from "@/lib/matching";
import { MatchLoader } from "@/components/ai/match-loader";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/form";
import { Flash, StatusBadge } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { CopyButton } from "@/components/shared/copy-button";
import { applyToOpportunity } from "../../actions";
import { compensationLabel, formatDate, formatNaira, opportunityTypeLabel } from "@/lib/utils";

export default async function OpportunityDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("student");

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const opp = await loadOpportunity(supabase, id);
  if (!opp) notFound();

  const [{ data: app }, match, salesRes] = await Promise.all([
    supabase.from("applications").select("id, status, referral_code, message").eq("opportunity_id", id).eq("student_id", user.id).maybeSingle(),
    getSavedMatch(supabase, id, user.id),
    supabase.from("sales").select("id, amount").eq("opportunity_id", id).eq("student_id", user.id),
  ]);

  const skills = (opp.opportunity_skills ?? []).map((s) => s.skill);
  const mySales = (salesRes.data ?? []) as any[];
  const canApply = opp.status === "open" && !app;

  return (
    <>
      <Link href="/student/opportunities" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-white">
        <ArrowLeft className="h-4 w-4" /> All opportunities
      </Link>

      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      {app?.status === "accepted" || app?.status === "completed" ? (
        <div className="mb-6 rounded-2xl border border-brand/40 bg-gradient-to-r from-brand/20 to-brand/5 p-5 shadow-glow">
          <p className="font-display text-xl font-bold text-brand">🎉 Application accepted</p>
          <p className="mt-1 text-sm text-white/80">
            {opp.type === "sales"
              ? "You’re an official campus ambassador. Share your referral code to start earning."
              : "The business selected you for this project. They’ll be in touch with next steps."}
          </p>
          {app.referral_code ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-navy-950 px-4 py-2 font-mono text-lg font-bold tracking-wide text-brand">
                {app.referral_code}
              </code>
              <CopyButton value={app.referral_code} />
              <span className="text-sm text-muted">
                {mySales.length} sales · {formatNaira(mySales.reduce((s, x) => s + Number(x.amount), 0))} earned
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={opp.type === "sales" ? "brand" : "info"}>{opportunityTypeLabel(opp.type)}</Badge>
              {opp.status === "closed" ? <Badge tone="danger">Closed</Badge> : <Badge tone="brand">Open</Badge>}
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">{opp.title}</h1>
            <p className="mt-2 flex items-center gap-2 text-muted">
              <Building2 className="h-4 w-4" /> {opp.business_profiles?.business_name}
              {opp.business_profiles?.industry ? ` · ${opp.business_profiles.industry}` : ""}
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Fact icon={<Wallet className="h-4 w-4" />} label="Compensation" value={compensationLabel(opp.compensation_type, opp.compensation_amount)} />
              <Fact icon={<Users className="h-4 w-4" />} label={opp.type === "sales" ? "Ambassadors needed" : "Students needed"} value={String(opp.target_students)} />
              <Fact icon={<GraduationCap className="h-4 w-4" />} label="Campus" value={opp.university ?? "Any university"} />
              <Fact icon={<CalendarDays className="h-4 w-4" />} label="Deadline" value={formatDate(opp.deadline)} />
              {opp.product ? <Fact icon={<Target className="h-4 w-4" />} label="Product" value={opp.product} /> : null}
              {opp.target_audience ? <Fact icon={<Users className="h-4 w-4" />} label="Target audience" value={opp.target_audience} /> : null}
            </div>

            <h2 className="mt-8 font-display text-lg font-bold">About this opportunity</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-white/75">{opp.description || "No description provided."}</p>

            {opp.preferred_experience ? (
              <>
                <h2 className="mt-6 font-display text-lg font-bold">Preferred experience</h2>
                <p className="mt-2 text-white/75">{opp.preferred_experience}</p>
              </>
            ) : null}

            {skills.length > 0 && (
              <>
                <h2 className="mt-6 font-display text-lg font-bold">Required skills</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <Badge key={s} tone="brand">
                      {s}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <MatchLoader opportunityId={opp.id} initialMatch={match} />

          <section className="surface p-5">
            <h3 className="font-display text-base font-bold">Apply</h3>
            {app ? (
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  Your application: <StatusBadge status={app.status} />
                </div>
                {app.status === "pending" ? <p className="text-sm text-muted">The business is reviewing your application.</p> : null}
              </div>
            ) : canApply ? (
              <form action={applyToOpportunity} className="mt-3 space-y-3">
                <input type="hidden" name="opportunityId" value={opp.id} />
                <Textarea name="message" placeholder="Optional: tell the business why you’re a great fit" maxLength={1000} className="min-h-[96px]" />
                <SubmitButton size="lg" className="w-full" pendingText="Applying…">
                  Apply now
                </SubmitButton>
              </form>
            ) : (
              <p className="mt-3 text-sm text-muted">This opportunity is closed.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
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
