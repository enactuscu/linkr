"use client";

import { useState } from "react";
import { X } from "lucide-react";

/** Chip input. Submits the skills as one comma-separated hidden field. */
export function SkillsInput({
  name,
  defaultValue = [],
  placeholder = "Type a skill and press Enter",
  suggestions = [],
}: {
  name: string;
  defaultValue?: string[];
  placeholder?: string;
  suggestions?: string[];
}) {
  const [skills, setSkills] = useState<string[]>(defaultValue);
  const [draft, setDraft] = useState("");

  function add(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setSkills((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (!next.some((x) => x.toLowerCase() === p.toLowerCase()) && next.length < 20) next.push(p);
      }
      return next;
    });
    setDraft("");
  }

  return (
    <div>
      <div className="flex min-h-[44px] flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-navy-950/60 px-2.5 py-2 focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/25">
        {skills.map((s) => (
          <span
            key={s}
            className="inline-flex items-center gap-1 rounded-lg bg-brand/15 px-2 py-1 text-xs font-semibold text-brand ring-1 ring-brand/25"
          >
            {s}
            <button
              type="button"
              aria-label={`Remove ${s}`}
              onClick={() => setSkills((prev) => prev.filter((x) => x !== s))}
              className="rounded p-0.5 hover:bg-brand/20"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && skills.length) {
              setSkills((prev) => prev.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
          placeholder={skills.length ? "" : placeholder}
          className="min-w-[140px] flex-1 bg-transparent px-1 text-sm text-white placeholder:text-white/30 focus:outline-none"
        />
      </div>
      <input type="hidden" name={name} value={skills.join(",")} />
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions
            .filter((s) => !skills.some((x) => x.toLowerCase() === s.toLowerCase()))
            .slice(0, 8)
            .map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-muted hover:border-brand/40 hover:text-white"
              >
                + {s}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
