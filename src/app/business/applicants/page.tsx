/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Check, X } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { decideApplication } from "../actions";
import { Avatar, EmptyState, Flash, MatchBadge, PageHeader, StatusBadge } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Applicants" };

export default async function BusinessApplicants({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("business");

  const { data: oppRows } = await supabase.from("opportunities").select("id, title").eq("business_id", user.id);
  const opps = (oppRows ?? []) as any[];
  const ids = opps.map((o) => o.id);

  const [appsRes, matchRes] = ids.length
    ? await Promise.all([
        supabase
          .from("applications")
          .select("id, status, message, created_at, opportunity_id, student_id, referral_code, student_profiles(university, department, profiles(full_name))")
          .in("opportunity_id", ids)
          .order("created_at", { ascending: false }),
        supabase.from("ai_matches").select("opportunity_id, student_id, score").in("opportunity_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const scoreOf = new Map<string, number>(((matchRes.data ?? []) as any[]).map((m) => [m.opportunity_id + ":" + m.student_id, m.score]));
  const apps = ((appsRes.data ?? []) as any[]).map((a) => {
    const sp = Array.isArray(a.student_profiles) ? a.student_profiles[0] : a.student_profiles;
    const pr = Array.isArray(sp?.profiles) ? sp.profiles[0] : sp?.profiles;
    return {
      ...a,
      name: (pr?.full_name as string) ?? "Student",
      university: sp?.university as string | undefined,
      department: sp?.department as string | undefined,
      title: opps.find((o) => o.id === a.opportunity_id)?.title as string,
      score: scoreOf.get(a.opportunity_id + ":" + a.student_id),
    };
  });

  return (
    <>
      <PageHeader title="Applicants" subtitle="Everyone who applied to your opportunities." />
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      {apps.length === 0 ? (
        <EmptyState title="No applicants yet" body="When students apply to your opportunities, they’ll appear here." action={{ href: "/business/opportunities", label: "View opportunities" }} />
      ) : (
        <div className="space-y-4">
          {apps.map((a) => (
            <div key={a.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={a.name} size="lg" />
                  <div>
                    <Link href={`/business/students/${a.student_id}`} className="font-display text-lg font-bold hover:text-brand">
                      {a.name}
                    </Link>
                    <p className="text-sm text-muted">
                      {a.university ?? "University not set"}
                      {a.department ? ` · ${a.department}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-white/40">
                      Applied to{" "}
                      <Link href={`/business/opportunities/${a.opportunity_id}`} className="text-white/70 hover:text-brand">
                        {a.title}
                      </Link>{" "}
                      · {formatDate(a.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.status} />
                  {typeof a.score === "number" ? <MatchBadge score={a.score} /> : null}
                </div>
              </div>

              {a.message ? <p className="mt-3 rounded-xl bg-white/5 px-4 py-3 text-sm text-white/75">“{a.message}”</p> : null}

              {a.status === "pending" ? (
                <div className="mt-4 flex gap-2">
                  <form action={decideApplication}>
                    <input type="hidden" name="applicationId" value={a.id} />
                    <input type="hidden" name="decision" value="accepted" />
                    <input type="hidden" name="returnTo" value="/business/applicants" />
                    <SubmitButton size="sm" pendingText="Accepting…">
                      <Check className="h-4 w-4" /> Accept
                    </SubmitButton>
                  </form>
                  <form action={decideApplication}>
                    <input type="hidden" name="applicationId" value={a.id} />
                    <input type="hidden" name="decision" value="rejected" />
                    <input type="hidden" name="returnTo" value="/business/applicants" />
                    <SubmitButton size="sm" variant="danger" pendingText="Rejecting…">
                      <X className="h-4 w-4" /> Reject
                    </SubmitButton>
                  </form>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
