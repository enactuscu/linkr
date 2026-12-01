import Link from "next/link";
import type { ReactNode } from "react";
import { Building2, CalendarDays, GraduationCap, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MatchBadge } from "@/components/shared/bits";
import { compensationLabel, formatDate, opportunityTypeLabel } from "@/lib/utils";
import type { Opportunity } from "@/lib/types";

export function OpportunityCard({
  opportunity: o,
  href,
  score,
  footer,
  showDeadline = false,
}: {
  opportunity: Opportunity;
  href: string;
  score?: number | null;
  footer?: ReactNode;
  showDeadline?: boolean;
}) {
  const skills = (o.opportunity_skills ?? []).map((s) => s.skill);

  return (
    <div className="surface group flex flex-col p-5 transition-colors hover:border-brand/30">
      <div className="flex items-start justify-between gap-3">
        <Badge tone={o.type === "sales" ? "brand" : "info"}>{opportunityTypeLabel(o.type)}</Badge>
        {typeof score === "number" ? <MatchBadge score={score} /> : null}
      </div>

      <Link href={href} className="mt-3 block">
        <h3 className="font-display text-lg font-bold leading-snug group-hover:text-brand">{o.title}</h3>
      </Link>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <Building2 className="h-3.5 w-3.5" />
        {o.business_profiles?.business_name ?? "Business"}
      </p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-white/75">
        <span className="flex items-center gap-1.5">
          <Wallet className="h-4 w-4 text-brand" />
          {compensationLabel(o.compensation_type, o.compensation_amount)}
        </span>
        {o.university ? (
          <span className="flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-brand" />
            {o.university}
          </span>
        ) : null}
        {showDeadline ? (
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-brand" />
            {formatDate(o.deadline)}
          </span>
        ) : null}
      </div>

      {skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
          {skills.length > 5 ? <Badge>+{skills.length - 5}</Badge> : null}
        </div>
      )}

      {footer ? <div className="mt-5 flex flex-wrap items-center gap-2 pt-1">{footer}</div> : null}
    </div>
  );
}
