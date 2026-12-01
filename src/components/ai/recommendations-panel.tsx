"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MatchBadge, StatusBadge } from "@/components/shared/bits";
import { compensationLabel, opportunityTypeLabel } from "@/lib/utils";
import { callAiService } from "@/lib/ai-api";
import type { AiRunInfo, RecommendedOpportunity } from "@/lib/types";

/**
 * "Recommended for you". Shows saved results immediately, then asks the server
 * (which calls Gemini only for anything new or changed) for fresh scores.
 */
export function RecommendationsPanel({
  initialItems,
  limit = 3,
}: {
  initialItems: RecommendedOpportunity[];
  limit?: number;
}) {
  const [items, setItems] = useState<RecommendedOpportunity[]>(initialItems);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<AiRunInfo["source"] | null>(null);
  const started = useRef(false);

  const run = useCallback(async (force: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await callAiService<{ items: RecommendedOpportunity[]; info: AiRunInfo }>(
        "/ai/recommend-opportunities",
        { force },
      );
      const data = res.data;
      if (!res.ok) throw new Error(data?.error ?? "Could not load recommendations.");
      setItems(data.items as RecommendedOpportunity[]);
      setSource((data.info as AiRunInfo).source);
      if ((data.info as AiRunInfo).error) setError((data.info as AiRunInfo).error as string);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load recommendations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run(false);
  }, [run]);

  const shown = items.slice(0, limit);
  const scored = items.some((i) => i.match);

  return (
    <section className="surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <Sparkles className="h-5 w-5 text-brand" /> Recommended for you
          </h2>
          <p className="mt-0.5 text-sm text-muted">Ranked by the LINKR AI matching engine (Google Gemini).</p>
        </div>
        <button
          type="button"
          onClick={() => run(true)}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-semibold text-muted hover:bg-white/5 hover:text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Re-run AI
        </button>
      </div>

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {error}
            {scored ? " Showing the latest saved results." : " The rest of the app still works — browse opportunities below."}
          </span>
        </div>
      ) : null}

      <div className="mt-5 space-y-3">
        {loading && shown.length === 0
          ? [0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)
          : shown.map(({ opportunity: o, match, application }) => (
              <Link
                key={o.id}
                href={`/student/opportunities/${o.id}`}
                className="surface-soft group block p-4 transition-colors hover:border-brand/30 hover:bg-navy-700/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold group-hover:text-brand">{o.title}</h3>
                      <Badge tone={o.type === "sales" ? "brand" : "info"}>{opportunityTypeLabel(o.type)}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {o.business_profiles?.business_name ?? "Business"}
                      {o.university ? ` · ${o.university}` : ""} · {compensationLabel(o.compensation_type, o.compensation_amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {application ? <StatusBadge status={application.status} /> : null}
                    {match ? (
                      <MatchBadge score={match.score} />
                    ) : loading ? (
                      <span className="skeleton inline-block h-8 w-24" />
                    ) : null}
                  </div>
                </div>
                {match ? <p className="mt-3 line-clamp-2 text-sm text-white/70">{match.explanation}</p> : null}
              </Link>
            ))}

        {!loading && shown.length === 0 ? (
          <p className="rounded-xl bg-white/5 px-4 py-6 text-center text-sm text-muted">
            No open opportunities yet. Check back soon!
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <p className="text-xs text-white/35">
          {source === "gemini" || source === "mixed" ? "Freshly scored by Gemini." : source === "cache" ? "Saved AI results." : ""}
        </p>
        <Link href="/student/opportunities" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
          Browse all opportunities <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
