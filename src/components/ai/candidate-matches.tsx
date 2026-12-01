"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Loader2, RefreshCw, Sparkles, UserRound, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, MatchBadge, MatchBar, MatchExplanation, StatusBadge } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { decideCandidate } from "@/app/business/actions";
import { callAiService } from "@/lib/ai-api";
import type { AiRunInfo, CandidateMatch } from "@/lib/types";

/**
 * AI candidate matching for one opportunity. Shows saved results immediately, then asks the
 * server (which calls Gemini only for anything new or changed) for fresh scores.
 */
export function CandidateMatches({
  opportunityId,
  initialItems,
  isNew,
  returnTo,
}: {
  opportunityId: string;
  initialItems: CandidateMatch[];
  isNew: boolean;
  returnTo: string;
}) {
  const [items, setItems] = useState<CandidateMatch[]>(initialItems);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<AiRunInfo["source"] | null>(null);
  const started = useRef(false);

  const run = useCallback(
    async (force: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const res = await callAiService<{ items: CandidateMatch[]; info: AiRunInfo }>("/ai/match-students", {
          opportunityId,
          force,
        });
        const data = res.data;
        if (!res.ok) throw new Error(data?.error ?? "Could not load AI matches.");
        setItems(data.items as CandidateMatch[]);
        setSource((data.info as AiRunInfo).source);
        if ((data.info as AiRunInfo).error) setError((data.info as AiRunInfo).error as string);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load AI matches.");
      } finally {
        setLoading(false);
      }
    },
    [opportunityId],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run(false);
  }, [run]);

  // When the server re-renders after an accept/reject, take the fresh application statuses.
  useEffect(() => {
    const apps = new Map(initialItems.map((i) => [i.student.id, i.application]));
    setItems((prev) => prev.map((it) => ({ ...it, application: apps.get(it.student.id) ?? null })));
  }, [initialItems]);

  const scored = items.some((i) => i.match);

  return (
    <section className="surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <Sparkles className="h-5 w-5 text-brand" /> AI candidate matching
          </h2>
          <p className="mt-0.5 text-sm text-muted">Recommended students, ranked by Google Gemini with reasons.</p>
        </div>
        <button
          type="button"
          onClick={() => run(true)}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-semibold text-muted hover:bg-white/5 hover:text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Re-run AI matching
        </button>
      </div>

      {loading && !scored ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand/25 bg-brand/10 px-4 py-3 text-sm text-brand">
          <Loader2 className="h-4 w-4 animate-spin" />
          {isNew ? "Gemini is ranking students for your new opportunity…" : "Gemini is analysing student profiles…"}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {error}
            {scored ? " Showing the latest saved results." : " You can still review applicants below."}
          </span>
        </div>
      ) : null}

      <div className="mt-5 space-y-4">
        {loading && !scored
          ? [0, 1, 2].map((i) => <div key={i} className="skeleton h-36" />)
          : items.map((c, idx) => (
              <article key={c.student.id} className="surface-soft p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {c.match ? (
                      <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-muted sm:flex">
                        {idx + 1}
                      </span>
                    ) : null}
                    <Avatar name={c.student.full_name} src={c.student.avatar_url} size="lg" />
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-lg font-bold">{c.student.full_name}</h3>
                      <p className="truncate text-sm text-muted">
                        {c.student.university ?? "University not set"}
                        {c.student.department ? ` · ${c.student.department}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.application ? <StatusBadge status={c.application.status} /> : <Badge>Not applied</Badge>}
                    {c.match ? <MatchBadge score={c.match.score} /> : <Badge>Not scored</Badge>}
                  </div>
                </div>

                {c.match ? (
                  <div className="mt-4 space-y-3">
                    <MatchBar score={c.match.score} />
                    <MatchExplanation match={c.match} />
                  </div>
                ) : null}

                {c.student.skills.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {c.student.skills.slice(0, 7).map((s) => (
                      <Badge key={s}>{s}</Badge>
                    ))}
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/business/students/${c.student.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-sm font-semibold text-muted hover:bg-white/5 hover:text-white"
                  >
                    <UserRound className="h-4 w-4" /> View profile
                  </Link>

                  {(!c.application || c.application.status === "pending") && (
                    <>
                      <form action={decideCandidate}>
                        <input type="hidden" name="opportunityId" value={opportunityId} />
                        <input type="hidden" name="studentId" value={c.student.id} />
                        <input type="hidden" name="decision" value="accepted" />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <SubmitButton size="sm" pendingText="Accepting…">
                          <Check className="h-4 w-4" /> {c.application ? "Accept" : "Select"}
                        </SubmitButton>
                      </form>
                      <form action={decideCandidate}>
                        <input type="hidden" name="opportunityId" value={opportunityId} />
                        <input type="hidden" name="studentId" value={c.student.id} />
                        <input type="hidden" name="decision" value="rejected" />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <SubmitButton size="sm" variant="danger" pendingText="Rejecting…">
                          <X className="h-4 w-4" /> Reject
                        </SubmitButton>
                      </form>
                    </>
                  )}
                  {c.application?.status === "pending" ? (
                    <span className="text-xs text-brand">Applied · waiting for your decision</span>
                  ) : null}
                </div>
              </article>
            ))}

        {!loading && items.length === 0 ? (
          <p className="rounded-xl bg-white/5 px-4 py-8 text-center text-sm text-muted">No student profiles on LINKR yet.</p>
        ) : null}
      </div>

      {source ? (
        <p className="mt-4 text-xs text-white/35">
          {source === "gemini" || source === "mixed" ? "Freshly scored by Gemini." : source === "cache" ? "Saved AI results." : ""}
        </p>
      ) : null}
    </section>
  );
}
