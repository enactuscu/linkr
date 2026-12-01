/* eslint-disable @typescript-eslint/no-explicit-any */
import { CircleDollarSign, Receipt, Rocket } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { EmptyState, PageHeader, StatCard } from "@/components/shared/bits";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatNaira } from "@/lib/utils";

export const metadata = { title: "Earnings" };

export default async function StudentEarnings() {
  const { supabase, user } = await requireRole("student");

  const [earnRes, appsRes] = await Promise.all([
    supabase
      .from("earnings")
      .select("id, amount, kind, created_at, opportunity_id, opportunities(title)")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("student_id", user.id).eq("status", "accepted"),
  ]);

  const rows = ((earnRes.data ?? []) as any[]).map((e) => ({
    ...e,
    title: (Array.isArray(e.opportunities) ? e.opportunities[0] : e.opportunities)?.title as string | undefined,
  }));

  const total = rows.reduce((s, e) => s + Number(e.amount), 0);
  const commissionRows = rows.filter((r) => r.kind === "commission");
  const projectTotal = rows.filter((r) => r.kind === "project_payment").reduce((s, e) => s + Number(e.amount), 0);

  const byCampaign = new Map<string, { title: string; sales: number; total: number }>();
  for (const r of rows) {
    const cur = byCampaign.get(r.opportunity_id) ?? { title: r.title ?? "Opportunity", sales: 0, total: 0 };
    if (r.kind === "commission") cur.sales += 1;
    cur.total += Number(r.amount);
    byCampaign.set(r.opportunity_id, cur);
  }

  return (
    <>
      <PageHeader title="Earnings" subtitle="Commission and project income tracked on LINKR." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total earned" value={formatNaira(total)} icon={<CircleDollarSign className="h-5 w-5" />} accent />
        <StatCard label="Sales" value={commissionRows.length} icon={<Receipt className="h-5 w-5" />} hint="Successful referrals" />
        <StatCard label="Active campaigns" value={appsRes.count ?? 0} icon={<Rocket className="h-5 w-5" />} hint={projectTotal ? `${formatNaira(projectTotal)} from projects` : "Accepted"} />
      </div>

      <p className="mt-4 text-xs text-white/40">
        Earnings are tracked for the demo. LINKR does not process real payments in this version.
      </p>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No earnings yet" body="When a business records a sale against your referral code, it shows up here." />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <section className="surface p-6">
            <h2 className="font-display text-lg font-bold">By campaign</h2>
            <div className="mt-4 divide-y divide-white/10">
              {[...byCampaign.values()].map((c) => (
                <div key={c.title} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{c.title}</p>
                    <p className="text-xs text-muted">{c.sales > 0 ? `${c.sales} sales` : "Project payment"}</p>
                  </div>
                  <p className="font-display font-bold text-brand">{formatNaira(c.total)}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="surface p-6">
            <h2 className="font-display text-lg font-bold">Recent activity</h2>
            <div className="mt-4 divide-y divide-white/10">
              {rows.slice(0, 12).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.title}</p>
                    <p className="text-xs text-muted">{formatDate(r.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={r.kind === "commission" ? "brand" : "info"}>{r.kind === "commission" ? "Sale" : "Project"}</Badge>
                    <p className="w-20 text-right font-semibold">+{formatNaira(r.amount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
