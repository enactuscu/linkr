/* eslint-disable @typescript-eslint/no-explicit-any */
import { requireRole } from "@/lib/auth";
import { EmptyState, PageHeader, StatCard } from "@/components/shared/bits";
import { BRAND } from "@/lib/brand";
import { formatNaira } from "@/lib/utils";

export const metadata = { title: "Analytics" };

export default async function BusinessAnalytics() {
  const { supabase, user } = await requireRole("business");

  const { data: oppRows } = await supabase
    .from("opportunities")
    .select("id, title, type, target_students")
    .eq("business_id", user.id);
  const opps = (oppRows ?? []) as any[];
  const ids = opps.map((o) => o.id);

  if (ids.length === 0) {
    return (
      <>
        <PageHeader title="Analytics" subtitle="How your campaigns are performing." />
        <EmptyState title="No data yet" body="Publish an opportunity to start seeing analytics." action={{ href: "/business/create", label: "Create opportunity" }} />
      </>
    );
  }

  const [appsRes, salesRes, earnRes] = await Promise.all([
    supabase.from("applications").select("id, status, opportunity_id").in("opportunity_id", ids),
    supabase.from("sales").select("opportunity_id, student_id").in("opportunity_id", ids),
    supabase
      .from("earnings")
      .select("opportunity_id, student_id, amount, student_profiles(profiles(full_name))")
      .in("opportunity_id", ids),
  ]);
  const apps = (appsRes.data ?? []) as any[];
  const sales = (salesRes.data ?? []) as any[];
  const earnings = (earnRes.data ?? []) as any[];

  const selected = apps.filter((a) => a.status === "accepted" || a.status === "completed").length;
  const paid = earnings.reduce((s, e) => s + Number(e.amount), 0);
  const fee = paid * BRAND.platformFeeRate;
  const selectionRate = apps.length ? Math.round((selected / apps.length) * 100) : 0;

  const perOpp = opps.map((o) => ({
    title: o.title as string,
    applicants: apps.filter((a) => a.opportunity_id === o.id).length,
    sales: sales.filter((s) => s.opportunity_id === o.id).length,
    paid: earnings.filter((e) => e.opportunity_id === o.id).reduce((s, e) => s + Number(e.amount), 0),
  }));
  const maxApplicants = Math.max(1, ...perOpp.map((p) => p.applicants));
  const maxPaid = Math.max(1, ...perOpp.map((p) => p.paid));

  const byStudent = new Map<string, { name: string; sales: number; total: number }>();
  for (const e of earnings) {
    const sp = Array.isArray(e.student_profiles) ? e.student_profiles[0] : e.student_profiles;
    const pr = Array.isArray(sp?.profiles) ? sp.profiles[0] : sp?.profiles;
    const cur = byStudent.get(e.student_id) ?? { name: pr?.full_name ?? "Student", sales: 0, total: 0 };
    cur.total += Number(e.amount);
    byStudent.set(e.student_id, cur);
  }
  for (const s of sales) {
    const cur = byStudent.get(s.student_id);
    if (cur) cur.sales += 1;
  }
  const top = [...byStudent.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  return (
    <>
      <PageHeader title="Analytics" subtitle="How your campaigns are performing." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Applicants" value={apps.length} />
        <StatCard label="Selection rate" value={`${selectionRate}%`} hint={`${selected} selected`} />
        <StatCard label="Sales driven" value={sales.length} />
        <StatCard label="Paid to students" value={formatNaira(paid)} accent />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="surface p-6">
          <h2 className="font-display text-xl font-bold">Applicants by opportunity</h2>
          <div className="mt-5 space-y-4">
            {perOpp.map((p) => (
              <div key={p.title}>
                <div className="flex justify-between text-sm">
                  <span className="truncate pr-3 font-medium">{p.title}</span>
                  <span className="font-semibold">{p.applicants}</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(p.applicants / maxApplicants) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface p-6">
          <h2 className="font-display text-xl font-bold">Paid out by opportunity</h2>
          <div className="mt-5 space-y-4">
            {perOpp.map((p) => (
              <div key={p.title}>
                <div className="flex justify-between text-sm">
                  <span className="truncate pr-3 font-medium">{p.title}</span>
                  <span className="font-semibold text-brand">{formatNaira(p.paid)}</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-brand-soft" style={{ width: `${(p.paid / maxPaid) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface p-6">
          <h2 className="font-display text-xl font-bold">Top performing students</h2>
          {top.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Record sales or complete projects to see your top students.</p>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {top.map((t, i) => (
                <div key={t.name + i} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-muted">{i + 1}</span>
                    <div>
                      <p className="text-sm font-semibold">{t.name}</p>
                      {t.sales > 0 ? <p className="text-xs text-muted">{t.sales} sales</p> : null}
                    </div>
                  </div>
                  <p className="font-display font-bold text-brand">{formatNaira(t.total)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface p-6">
          <h2 className="font-display text-xl font-bold">Cost breakdown</h2>
          <p className="mt-1 text-sm text-muted">Demo model: the business pays the student payout plus a small LINKR platform fee.</p>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Student payouts</dt><dd className="font-semibold">{formatNaira(paid)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">LINKR platform fee ({Math.round(BRAND.platformFeeRate * 100)}%)</dt><dd className="font-semibold">{formatNaira(fee)}</dd></div>
            <div className="flex justify-between border-t border-white/10 pt-3 text-base"><dt className="font-semibold">Total business spend</dt><dd className="font-display font-bold text-brand">{formatNaira(paid + fee)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-white/35">Illustrative only. No real payments are processed in this MVP.</p>
        </section>
      </div>
    </>
  );
}
