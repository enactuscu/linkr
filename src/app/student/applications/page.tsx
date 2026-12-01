/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/bits";
import { CopyButton } from "@/components/shared/copy-button";
import { compensationLabel, formatDate, opportunityTypeLabel } from "@/lib/utils";

export const metadata = { title: "Applications" };

export default async function StudentApplications() {
  const { supabase, user } = await requireRole("student");

  const { data } = await supabase
    .from("applications")
    .select(
      "id, status, created_at, referral_code, opportunities(id, title, type, compensation_type, compensation_amount, university, business_profiles(business_name))",
    )
    .eq("student_id", user.id)
    .order("created_at", { ascending: false });

  const apps = ((data ?? []) as any[]).map((a) => {
    const o = Array.isArray(a.opportunities) ? a.opportunities[0] : a.opportunities;
    const bp = Array.isArray(o?.business_profiles) ? o.business_profiles[0] : o?.business_profiles;
    return { ...a, opp: o, business: bp?.business_name as string | undefined };
  });

  return (
    <>
      <PageHeader title="Applications" subtitle="Track every opportunity you’ve applied to." />

      {apps.length === 0 ? (
        <EmptyState
          title="No applications yet"
          body="Browse opportunities and apply to the ones that fit you best."
          action={{ href: "/student/opportunities", label: "Browse opportunities" }}
        />
      ) : (
        <div className="space-y-4">
          {apps.map((a) => {
            const accepted = a.status === "accepted" || a.status === "completed";
            return (
              <div key={a.id} className={"surface p-5 " + (accepted ? "border-brand/30" : "")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/student/opportunities/${a.opp?.id}`} className="font-display text-lg font-bold hover:text-brand">
                      {a.opp?.title}
                    </Link>
                    <p className="mt-1 text-sm text-muted">
                      {a.business} · {opportunityTypeLabel(a.opp?.type)} ·{" "}
                      {compensationLabel(a.opp?.compensation_type, a.opp?.compensation_amount)}
                    </p>
                    <p className="mt-1 text-xs text-white/40">Applied {formatDate(a.created_at)}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                {accepted ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-brand/10 p-3">
                    <span className="text-sm font-semibold text-brand">Application accepted</span>
                    {a.referral_code ? (
                      <>
                        <code className="rounded-lg bg-navy-950 px-3 py-1.5 font-mono text-sm font-bold text-brand">{a.referral_code}</code>
                        <CopyButton value={a.referral_code} />
                      </>
                    ) : null}
                    <Link href="/student/my-work" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                      Go to My Work <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
