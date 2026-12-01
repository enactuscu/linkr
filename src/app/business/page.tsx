/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Check, PlusCircle, X } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { decideApplication } from "./actions";
import { Avatar, EmptyState, Flash, MatchBadge, PageHeader, StatCard } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatNaira } from "@/lib/utils";

export const metadata = { title: "Business dashboard" };

export default async function BusinessDashboard({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("business");

  const { data: oppRows } = await supabase
    .from("opportunities")
    .select("id, title, type, status, target_students, compensation_amount, compensation_type")
    .eq("business_id", user.id)
    .order("created_at", { ascending: false });
  const opps = (oppRows ?? []) as any[];
  const ids = opps.map((o) => o.id);

  const [appsRes, salesRes, earnRes, matchRes] = ids.length
    ? await Promise.all([
        supabase
          .from("applications")
          .select("id, status, opportunity_id, student_id, created_at, student_profiles(university, profiles(full_name))")
          .in("opportunity_id", ids)
          .order("created_at", { ascending: false }),
        supabase.from("sales").select("opportunity_id").in("opportunity_id", ids),
        supabase.from("earnings").select("opportunity_id, amount").in("opportunity_id", ids),
        supabase.from("ai_matches").select("opportunity_id, student_id, score").in("opportunity_id", ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const apps = (appsRes.data ?? []) as any[];
  const sales = (salesRes.data ?? []) as any[];
  const earnings = (earnRes.data ?? []) as any[];
  const scoreOf = new Map<string, number>(((matchRes.data ?? []) as any[]).map((m) => [m.opportunity_id + ":" + m.student_id, m.score]));

  const selected = apps.filter((a) => a.status === "accepted" || a.status === "completed").length;
  const totalPaid = earnings.reduce((s, e) => s + Number(e.amount), 0);
  const pending = apps.filter((a) => a.status === "pending");
  const titleOf = new Map<string, string>(opps.map((o) => [o.id, o.title]));

  const perf = opps.map((o) => {
    const oApps = apps.filter((a) => a.opportunity_id === o.id);
    return {
      ...o,
      applicants: oApps.length,
      selected: oApps.filter((a) => a.status === "accepted" || a.status === "completed").length,
      sales: sales.filter((s) => s.opportunity_id === o.id).length,
      paid: earnings.filter((e) => e.opportunity_id === o.id).reduce((s, e) => s + Number(e.amount), 0),
    };
  });

  return (
    <>
      <PageHeader
        title="Business dashboard"
        subtitle="Your campaigns, applicants and student performance."
        actions={
          <Link href="/business/create" className={buttonVariants()}>
            <PlusCircle className="h-4 w-4" /> Create opportunity
          </Link>
        }
      />
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Active opportunities" value={opps.filter((o) => o.status === "open").length} />
        <StatCard label="Total applicants" value={apps.length} hint={`${pending.length} pending`} />
        <StatCard label="Students selected" value={selected} />
        <StatCard label="Sales driven" value={sales.length} />
        <StatCard label="Total paid" value={formatNaira(totalPaid)} accent />
      </div>

      {opps.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Post your first opportunity"
            body="Create a campus sales campaign or a digital project and let AI find the best students for it."
            action={{ href: "/business/create", label: "Create opportunity" }}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="surface p-6">
            <h2 className="font-display text-xl font-bold">Campaign performance</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="pb-3 pr-3 font-semibold">Opportunity</th>
                    <th className="pb-3 pr-3 font-semibold">Applicants</th>
                    <th className="pb-3 pr-3 font-semibold">Selected</th>
                    <th className="pb-3 pr-3 font-semibold">Sales</th>
                    <th className="pb-3 text-right font-semibold">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {perf.slice(0, 8).map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-3">
                        <Link href={`/business/opportunities/${p.id}`} className="font-semibold hover:text-brand">
                          {p.title}
                        </Link>
                        <div className="mt-1">
                          <Badge tone={p.status === "open" ? "brand" : "neutral"}>{p.status === "open" ? "Open" : "Closed"}</Badge>
                        </div>
                      </td>
                      <td className="py-3 pr-3">{p.applicants}</td>
                      <td className="py-3 pr-3">
                        {p.selected}/{p.target_students}
                      </td>
                      <td className="py-3 pr-3">{p.type === "sales" ? p.sales : "—"}</td>
                      <td className="py-3 text-right font-semibold text-brand">{formatNaira(p.paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="surface p-6">
            <h2 className="font-display text-xl font-bold">Pending applicants</h2>
            <div className="mt-4 space-y-3">
              {pending.length === 0 ? (
                <p className="text-sm text-muted">No applications waiting for a decision.</p>
              ) : (
                pending.slice(0, 5).map((a) => {
                  const sp = Array.isArray(a.student_profiles) ? a.student_profiles[0] : a.student_profiles;
                  const pr = Array.isArray(sp?.profiles) ? sp.profiles[0] : sp?.profiles;
                  const name = pr?.full_name ?? "Student";
                  const score = scoreOf.get(a.opportunity_id + ":" + a.student_id);
                  return (
                    <div key={a.id} className="surface-soft p-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{name}</p>
                          <p className="truncate text-xs text-muted">{titleOf.get(a.opportunity_id)}</p>
                        </div>
                        {typeof score === "number" ? <MatchBadge score={score} className="px-2 py-1 text-xs" /> : null}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <form action={decideApplication}>
                          <input type="hidden" name="applicationId" value={a.id} />
                          <input type="hidden" name="decision" value="accepted" />
                          <input type="hidden" name="returnTo" value="/business" />
                          <SubmitButton size="sm" pendingText="…">
                            <Check className="h-4 w-4" /> Accept
                          </SubmitButton>
                        </form>
                        <form action={decideApplication}>
                          <input type="hidden" name="applicationId" value={a.id} />
                          <input type="hidden" name="decision" value="rejected" />
                          <input type="hidden" name="returnTo" value="/business" />
                          <SubmitButton size="sm" variant="danger" pendingText="…">
                            <X className="h-4 w-4" /> Reject
                          </SubmitButton>
                        </form>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            {pending.length > 5 ? (
              <Link href="/business/applicants" className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">
                View all applicants →
              </Link>
            ) : null}
          </section>
        </div>
      )}
    </>
  );
}
