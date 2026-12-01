"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { MatchBadge, MatchBar, MatchExplanation } from "@/components/shared/bits";
import { callAiService } from "@/lib/ai-api";
import type { MatchResult, RecommendedOpportunity } from "@/lib/types";

/** AI match card on an opportunity page. Uses the saved score, or asks the server to generate it. */
export function MatchLoader({
  opportunityId,
  initialMatch,
}: {
  opportunityId: string;
  initialMatch: MatchResult | null;
}) {
  const [match, setMatch] = useState<MatchResult | null>(initialMatch);
  const [loading, setLoading] = useState(!initialMatch);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (initialMatch || started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await callAiService<{ items?: RecommendedOpportunity[] }>("/ai/recommend-opportunities", {});
        const found = res.data.items?.find((i) => i.opportunity.id === opportunityId);
        if (found?.match) setMatch(found.match);
        else setFailed(true);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [initialMatch, opportunityId]);

  return (
    <div className="surface border-brand/20 p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-base font-bold">
          <Sparkles className="h-4 w-4 text-brand" /> Your AI match
        </h3>
        {match ? <MatchBadge score={match.score} /> : null}
      </div>
      <div className="mt-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Gemini is analysing your profile…
          </div>
        ) : match ? (
          <div className="space-y-3">
            <MatchBar score={match.score} />
            <MatchExplanation match={match} />
          </div>
        ) : (
          <p className="text-sm text-muted">
            {failed ? "AI match is unavailable right now. You can still apply." : "No AI match yet."}
          </p>
        )}
      </div>
    </div>
  );
}
