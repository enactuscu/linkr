/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { setOpportunityStatus } from "../actions";
import { OpportunityCard } from "@/components/shared/opportunity-card";
import { EmptyState, Flash, PageHeader } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Opportunities" };

export default async function BusinessOpportunities({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("business");

  const { data } = await supabase
    .from("opportunities")
    .select("*, business_profiles(business_name, industry, logo_url, rating), opportunity_skills(skill)")
    .eq("business_id", user.id)
    .order("created_at", { ascending: false });

  const opps = ((data ?? []) as any[]).map((o) => ({
    ...o,
    business_profiles: Array.isArray(o.business_profiles) ? o.business_profiles[0] : o.business_profiles,
  }));
  const ids = opps.map((o) => o.id);
  const { data: apps } = ids.length
    ? await supabase.from("applications").select("opportunity_id, status").in("opportunity_id", ids)
    : { data: [] };

  const counts = new Map<string, { total: number; selected: number }>();
  for (const a of (apps ?? []) as any[]) {
    const c = counts.get(a.opportunity_id) ?? { total: 0, selected: 0 };
    c.total += 1;
    if (a.status === "accepted" || a.status === "completed") c.selected += 1;
    counts.set(a.opportunity_id, c);
  }

  return (
    <>
      <PageHeader
        title="Opportunities"
        subtitle="Everything you’ve posted on LINKR."
        actions={
          <Link href="/business/create" className={buttonVariants()}>
            <PlusCircle className="h-4 w-4" /> Create opportunity
          </Link>
        }
      />
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      {opps.length === 0 ? (
        <EmptyState title="No opportunities yet" body="Post a campaign or project to start matching with students." action={{ href: "/business/create", label: "Create opportunity" }} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {opps.map((o) => {
            const c = counts.get(o.id) ?? { total: 0, selected: 0 };
            return (
              <OpportunityCard
                key={o.id}
                opportunity={o}
                href={`/business/opportunities/${o.id}`}
                showDeadline
                footer={
                  <>
                    <Badge tone={o.status === "open" ? "brand" : "neutral"}>{o.status === "open" ? "Open" : "Closed"}</Badge>
                    <Badge>{c.total} applicants</Badge>
                    <Badge>
                      {c.selected}/{o.target_students} selected
                    </Badge>
                    <Link href={`/business/opportunities/${o.id}`} className={buttonVariants({ size: "sm", variant: "secondary" }) + " ml-auto"}>
                      AI matches &amp; applicants
                    </Link>
                    <form action={setOpportunityStatus}>
                      <input type="hidden" name="opportunityId" value={o.id} />
                      <input type="hidden" name="status" value={o.status === "open" ? "closed" : "open"} />
                      <input type="hidden" name="returnTo" value="/business/opportunities" />
                      <SubmitButton size="sm" variant="ghost" pendingText="…">
                        {o.status === "open" ? "Close" : "Reopen"}
                      </SubmitButton>
                    </form>
                  </>
                }
              />
            );
          })}
        </div>
      )}
    </>
  );
}
