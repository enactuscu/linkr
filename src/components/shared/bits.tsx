import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, initials } from "@/lib/utils";
import type { ApplicationStatus, MatchResult } from "@/lib/types";

/* ------------------------------------------------------------------ */
export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dims = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl" }[size];
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={cn("rounded-full object-cover ring-1 ring-white/15", dims, className)} />;
  }
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand/80 to-brand-dark font-bold text-navy-900",
        dims,
        className,
      )}
      aria-label={name}
    >
      {initials(name)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function scoreTone(score: number) {
  if (score >= 85) return { text: "text-brand", bar: "bg-brand", ring: "ring-brand/40 bg-brand/10" };
  if (score >= 65) return { text: "text-brand-soft", bar: "bg-brand-soft/80", ring: "ring-brand-soft/30 bg-brand-soft/10" };
  return { text: "text-muted", bar: "bg-white/40", ring: "ring-white/15 bg-white/5" };
}

export function MatchBadge({ score, className }: { score: number; className?: string }) {
  const tone = scoreTone(score);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1",
        tone.ring,
        tone.text,
        className,
      )}
    >
      <Sparkles className="h-3.5 w-3.5" />
      {score}% match
    </span>
  );
}

export function MatchBar({ score }: { score: number }) {
  const tone = scoreTone(score);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", tone.bar)} style={{ width: `${score}%` }} />
    </div>
  );
}

export function MatchExplanation({ match }: { match: MatchResult }) {
  return (
    <div className="space-y-2">
      <p className="text-sm leading-relaxed text-white/80">{match.explanation}</p>
      {(match.strengths.length > 0 || match.gaps.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {match.strengths.map((s) => (
            <Badge key={"s" + s} tone="brand">
              + {s}
            </Badge>
          ))}
          {match.gaps.map((g) => (
            <Badge key={"g" + g} tone="warn">
              − {g}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
const STATUS: Record<ApplicationStatus, { label: string; tone: "neutral" | "brand" | "info" | "warn" | "danger" }> = {
  pending: { label: "Pending", tone: "warn" },
  accepted: { label: "Accepted", tone: "brand" },
  rejected: { label: "Rejected", tone: "danger" },
  completed: { label: "Completed", tone: "info" },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const s = STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/* ------------------------------------------------------------------ */
export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className={cn("surface p-5", accent && "border-brand/30 bg-gradient-to-br from-brand/15 to-navy-800")}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        {icon ? <span className="text-brand">{icon}</span> : null}
      </div>
      <p className="mt-3 font-display text-3xl font-bold tracking-tight">{value}</p>
      {hint ? <p className="mt-1 text-xs text-white/45">{hint}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: { href: string; label: string };
  icon?: ReactNode;
}) {
  return (
    <div className="surface-soft flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-brand/80">{icon}</div> : null}
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {body ? <p className="mt-1 max-w-md text-sm text-muted">{body}</p> : null}
      {action ? (
        <Link
          href={action.href}
          className="mt-5 inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-navy-900 hover:bg-brand-soft"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Flash({ tone, children }: { tone: "success" | "error" | "info"; children: ReactNode }) {
  const cls = {
    success: "border-brand/30 bg-brand/10 text-brand",
    error: "border-red-400/30 bg-red-500/10 text-red-300",
    info: "border-sky-300/25 bg-sky-400/10 text-sky-200",
  }[tone];
  return <div className={cn("mb-6 rounded-xl border px-4 py-3 text-sm font-medium", cls)}>{children}</div>;
}
