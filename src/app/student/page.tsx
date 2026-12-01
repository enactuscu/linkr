/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { ArrowRight, Briefcase, FileText, Rocket, Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { recommendOpportunitiesForStudent } from "@/lib/matching";
import { RecommendationsPanel } from "@/components/ai/recommendations-panel";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/shared/bits";
import { formatNaira } from "@/lib/utils";
import type { AiRunInfo, RecommendedOpportunity } from "@/lib/types";

export const metadata = { title: "Student dashboard" };

export default async function StudentDashboard() {
  const { supabase, user } = await requireRole("student");

  const [openRes, appsRes, earnRes, salesRes, rec] = await Promise.all([
    supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase
      .from("applications")
      .select("id, status, opportunities(id, title, type, business_profiles(business_name))")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("earnings").select("amount").eq("student_id", user.id),
    supabase.from("sales").select("id", { count: "exact", head: true }).eq("student_id", user.id),
    recommendOpportunitiesForStudent({ db: supabase, admin: createAdminClient() }, user.id, { generate: false }).catch(
      () => ({ items: [] as RecommendedOpportunity[], info: { source: "none" } as AiRunInfo }),
    ),
  ]);

  const apps = (appsRes.data ?? []) as any[];
  const active = apps.filter((a) => a.status === "accepted");
  const activeCampaigns = active.filter((a) => (Array.isArray(a.opportunities) ? a.opportunities[0] : a.opportunities)?.type === "sales");
  const totalEarned = ((earnRes.data ?? []) as any[]).reduce((sum, e) => sum + Number(e.amount), 0);
  const salesCount = salesRes.count ?? 0;

  const firstName = user.profile.full_name.split(" ")[0];

  return (
    <>
      <PageHeader title={`Hi ${firstName} 👋`} subtitle="Here’s what’s happening with your LINKR opportunities." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Available opportunities" value={openRes.count ?? 0} icon={<Briefcase className="h-5 w-5" />} hint="Open now" />
        <StatCard label="Applications" value={apps.length} icon={<FileText className="h-5 w-5" />} hint={`${apps.filter((a) => a.status === "pending").length} pending`} />
        <StatCard label="Active opportunities" value={active.length} icon={<Rocket className="h-5 w-5" />} hint="Accepted" />
        <StatCard label="Total earnings" value={formatNaira(totalEarned)} icon={<Wallet className="h-5 w-5" />} accent hint={`${salesCount} sales tracked`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecommendationsPanel initialItems={rec.items} />
        </div>

        <div className="space-y-6">
          <section className="surface border-brand/20 p-6">
            <h2 className="font-display text-xl font-bold">Earnings</h2>
            <p className="mt-1 text-sm text-muted">Commissions and project payments</p>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">Total earned</p>
            <p className="font-display text-4xl font-bold text-brand">{formatNaira(totalEarned)}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="surface-soft p-3">
                <p className="text-xs text-muted">Sales</p>
                <p className="font-display text-2xl font-bold">{salesCount}</p>
              </div>
              <div className="surface-soft p-3">
                <p className="text-xs text-muted">Active campaigns</p>
                <p className="font-display text-2xl font-bold">{activeCampaigns.length}</p>
              </div>
            </div>
            <Link href="/student/earnings" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              View earnings <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section className="surface p-6">
            <h2 className="font-display text-xl font-bold">Recent applications</h2>
            <div className="mt-4 space-y-3">
              {apps.length === 0 ? (
                <p className="text-sm text-muted">You haven’t applied yet. Pick a recommended opportunity to get started.</p>
              ) : (
                apps.slice(0, 4).map((a) => {
                  const o = Array.isArray(a.opportunities) ? a.opportunities[0] : a.opportunities;
                  const bp = Array.isArray(o?.business_profiles) ? o.business_profiles[0] : o?.business_profiles;
                  return (
                    <Link key={a.id} href={`/student/opportunities/${o?.id}`} className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-white/5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{o?.title}</p>
                        <p className="truncate text-xs text-muted">{bp?.business_name}</p>
                      </div>
                      <StatusBadge status={a.status} />
                    </Link>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {apps.length === 0 && rec.items.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No opportunities yet" body="When businesses post campaigns and projects, they’ll show up here." />
        </div>
      ) : null}
    </>
  );
}
