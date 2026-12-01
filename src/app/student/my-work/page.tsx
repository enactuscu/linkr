/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/bits";
import { CopyButton } from "@/components/shared/copy-button";
import { Badge } from "@/components/ui/badge";
import { compensationLabel, formatNaira, opportunityTypeLabel } from "@/lib/utils";

export const metadata = { title: "My Work" };

export default async function MyWork() {
  const { supabase, user } = await requireRole("student");

  const [appsRes, salesRes] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, status, referral_code, opportunities(id, title, type, compensation_type, compensation_amount, university, business_profiles(business_name))",
      )
      .eq("student_id", user.id)
      .in("status", ["accepted", "completed"])
      .order("created_at", { ascending: false }),
    supabase.from("sales").select("application_id, amount").eq("student_id", user.id),
  ]);

  const stats = new Map<string, { count: number; total: number }>();
  for (const s of (salesRes.data ?? []) as any[]) {
    const cur = stats.get(s.application_id) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(s.amount);
    stats.set(s.application_id, cur);
  }

  const work = ((appsRes.data ?? []) as any[]).map((a) => {
    const o = Array.isArray(a.opportunities) ? a.opportunities[0] : a.opportunities;
    const bp = Array.isArray(o?.business_profiles) ? o.business_profiles[0] : o?.business_profiles;
    return { ...a, opp: o, business: bp?.business_name as string | undefined };
  });

  return (
    <>
      <PageHeader title="My Work" subtitle="Your accepted campaigns and projects." />

      {work.length === 0 ? (
        <EmptyState
          title="Nothing active yet"
          body="Once a business accepts your application, the campaign or project appears here."
          action={{ href: "/student/opportunities", label: "Find opportunities" }}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {work.map((w) => {
            const st = stats.get(w.id) ?? { count: 0, total: 0 };
            const isSales = w.opp?.type === "sales";
            return (
              <div key={w.id} className="surface p-6">
                <div className="flex items-start justify-between gap-3">
                  <Badge tone={isSales ? "brand" : "info"}>{opportunityTypeLabel(w.opp?.type)}</Badge>
                  <StatusBadge status={w.status} />
                </div>
                <Link href={`/student/opportunities/${w.opp?.id}`} className="mt-3 block font-display text-xl font-bold hover:text-brand">
                  {w.opp?.title}
                </Link>
                <p className="mt-1 text-sm text-muted">
                  {w.business} · {compensationLabel(w.opp?.compensation_type, w.opp?.compensation_amount)}
                </p>

                {isSales ? (
                  <>
                    {w.referral_code ? (
                      <div className="mt-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your referral code</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <code className="rounded-lg bg-navy-950 px-4 py-2 font-mono text-base font-bold tracking-wide text-brand">
                            {w.referral_code}
                          </code>
                          <CopyButton value={w.referral_code} />
                        </div>
                      </div>
                    ) : null}
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="surface-soft p-3">
                        <p className="text-xs text-muted">Sales</p>
                        <p className="font-display text-2xl font-bold">{st.count}</p>
                      </div>
                      <div className="surface-soft p-3">
                        <p className="text-xs text-muted">Commission</p>
                        <p className="font-display text-2xl font-bold text-brand">{formatNaira(st.total)}</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-5 surface-soft p-4 text-sm">
                    {w.status === "completed" ? (
                      <p>
                        Project completed. <span className="font-semibold text-brand">{formatNaira(w.opp?.compensation_amount)}</span> logged
                        to your earnings.
                      </p>
                    ) : (
                      <p className="text-white/75">
                        Project in progress. Budget: <span className="font-semibold text-brand">{formatNaira(w.opp?.compensation_amount)}</span>.
                        The business will mark it complete when delivered.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
