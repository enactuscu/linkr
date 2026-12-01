/* eslint-disable @typescript-eslint/no-explicit-any */
import { Search } from "lucide-react";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { OpportunityCard } from "@/components/shared/opportunity-card";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/bits";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import type { Opportunity } from "@/lib/types";

export const metadata = { title: "Opportunities" };

const SELECT = "*, business_profiles(business_name, industry, logo_url, rating), opportunity_skills(skill)";

export default async function StudentOpportunities({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const { supabase, user } = await requireRole("student");
  const { q = "", type = "" } = await searchParams;

  let query = supabase.from("opportunities").select(SELECT).eq("status", "open").order("created_at", { ascending: false });
  if (type === "sales" || type === "service") query = query.eq("type", type);
  const [oppRes, matchRes, appRes] = await Promise.all([
    query,
    supabase.from("ai_matches").select("opportunity_id, score").eq("student_id", user.id),
    supabase.from("applications").select("opportunity_id, status").eq("student_id", user.id),
  ]);

  const scores = new Map<string, number>(((matchRes.data ?? []) as any[]).map((m) => [m.opportunity_id, m.score]));
  const apps = new Map<string, string>(((appRes.data ?? []) as any[]).map((a) => [a.opportunity_id, a.status]));

  const needle = q.trim().toLowerCase();
  const items = ((oppRes.data ?? []) as any[])
    .map((o) => ({ ...o, business_profiles: Array.isArray(o.business_profiles) ? o.business_profiles[0] : o.business_profiles }) as Opportunity)
    .filter((o) => {
      if (!needle) return true;
      const hay = [o.title, o.description, o.university, o.business_profiles?.business_name, ...(o.opportunity_skills ?? []).map((s) => s.skill)]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    })
    .sort((a, b) => (scores.get(b.id) ?? -1) - (scores.get(a.id) ?? -1));

  return (
    <>
      <PageHeader title="Opportunities" subtitle="Campus sales campaigns and digital projects from businesses on LINKR." />

      <form className="mb-6 grid gap-3 sm:grid-cols-[1fr_200px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <Input name="q" defaultValue={q} placeholder="Search by title, business, skill or campus" className="pl-10" />
        </div>
        <Select name="type" defaultValue={type}>
          <option value="">All types</option>
          <option value="sales">Campus Sales</option>
          <option value="service">Digital Service</option>
        </Select>
        <button className={buttonVariants({ variant: "secondary" })}>Filter</button>
      </form>

      {items.length === 0 ? (
        <EmptyState title="No opportunities found" body="Try a different search, or check back soon for new campaigns." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((o) => {
            const status = apps.get(o.id);
            return (
              <OpportunityCard
                key={o.id}
                opportunity={o}
                href={`/student/opportunities/${o.id}`}
                score={scores.get(o.id) ?? null}
                showDeadline
                footer={
                  status ? (
                    <StatusBadge status={status as any} />
                  ) : (
                    <Link href={`/student/opportunities/${o.id}`} className={buttonVariants({ size: "sm" })}>
                      View &amp; apply
                    </Link>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </>
  );
}
