"use client";

import { useActionState, useState } from "react";
import { Briefcase, Code2, Loader2, Rocket, Wand2 } from "lucide-react";
import { createOpportunity } from "../actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { SkillsInput } from "@/components/forms/skills-input";
import { cn } from "@/lib/utils";

type Kind = "sales" | "service";

interface Preset {
  type: Kind;
  title: string;
  description: string;
  university: string;
  product: string;
  preferred_experience: string;
  target_audience: string;
  compensation_amount: string;
  target_students: string;
  skills: string[];
}

const SALES_PRESET: Preset = {
  type: "sales",
  title: "GlowSkin Campus Ambassador Campaign",
  description:
    "Promote the GlowSkin Skincare Kit to students at Covenant University. Share your referral code with friends, classmates and student communities, and earn commission on every successful sale.",
  university: "Covenant University",
  product: "GlowSkin Skincare Kit",
  preferred_experience: "Sales or marketing experience; active in campus social groups and WhatsApp communities.",
  target_audience: "University students aged 18-25 interested in skincare and beauty.",
  compensation_amount: "2000",
  target_students: "25",
  skills: ["Sales", "Marketing", "Social Media"],
};

const SERVICE_PRESET: Preset = {
  type: "service",
  title: "Build an e-commerce website",
  description:
    "Design and build a modern, mobile-friendly online store for GlowSkin, including product pages, cart and checkout flow.",
  university: "Covenant University",
  product: "",
  preferred_experience: "Previous web projects or a portfolio of React work.",
  target_audience: "",
  compensation_amount: "200000",
  target_students: "1",
  skills: ["React", "UI/UX", "E-commerce"],
};

const EMPTY: Preset = {
  type: "sales",
  title: "",
  description: "",
  university: "Covenant University",
  product: "",
  preferred_experience: "",
  target_audience: "",
  compensation_amount: "",
  target_students: "1",
  skills: [],
};

export function CreateOpportunityForm() {
  const [preset, setPreset] = useState<Preset>(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [type, setType] = useState<Kind>("sales");
  const [state, action, pending] = useActionState(createOpportunity, {} as { error?: string });

  function load(p: Preset) {
    const deadline = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    setPreset({ ...p });
    setType(p.type);
    setFormKey((k) => k + 1);
    // deadline is an uncontrolled field; set after remount
    setTimeout(() => {
      const el = document.getElementById("deadline") as HTMLInputElement | null;
      if (el) el.value = deadline;
    }, 0);
  }

  const isSales = type === "sales";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Quick fill:</span>
        <button
          type="button"
          onClick={() => load(SALES_PRESET)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-brand/40 bg-brand/5 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/10"
        >
          <Wand2 className="h-3.5 w-3.5" /> GlowSkin ambassador campaign
        </button>
        <button
          type="button"
          onClick={() => load(SERVICE_PRESET)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-white/20 px-3 py-1.5 text-xs font-semibold text-muted hover:bg-white/5 hover:text-white"
        >
          <Wand2 className="h-3.5 w-3.5" /> E-commerce website project
        </button>
      </div>

      <form key={formKey} action={action} className="surface space-y-6 p-6 sm:p-8">
        <input type="hidden" name="type" value={type} />

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Opportunity type</p>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Opportunity type">
            {(
              [
                { value: "sales", title: "Campus Sales", body: "Students sell with a referral code and earn commission per sale.", Icon: Rocket },
                { value: "service", title: "Digital Service", body: "Students deliver a project (development, design, marketing) for a fixed budget.", Icon: Code2 },
              ] as const
            ).map(({ value, title, body, Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={type === value}
                onClick={() => setType(value)}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  type === value ? "border-brand bg-brand/10 shadow-glow" : "border-white/10 hover:border-white/25",
                )}
              >
                <Icon className={cn("h-5 w-5", type === value ? "text-brand" : "text-muted")} />
                <p className="mt-2 font-display font-bold">{title}</p>
                <p className="mt-0.5 text-xs text-muted">{body}</p>
              </button>
            ))}
          </div>
        </div>

        <Field label="Title" htmlFor="title">
          <Input id="title" name="title" required minLength={3} maxLength={160} defaultValue={preset.title} placeholder={isSales ? "GlowSkin Campus Ambassador Campaign" : "Build an e-commerce website"} />
        </Field>

        <Field label="Description" htmlFor="description">
          <Textarea id="description" name="description" defaultValue={preset.description} maxLength={4000} placeholder="What will the student do, and what does success look like?" />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="University / campus" htmlFor="university">
            <Input id="university" name="university" defaultValue={preset.university} placeholder="Covenant University" />
          </Field>
          {isSales ? (
            <Field label="Product" htmlFor="product">
              <Input id="product" name="product" defaultValue={preset.product} placeholder="GlowSkin Skincare Kit" />
            </Field>
          ) : (
            <Field label="Target audience (optional)" htmlFor="target_audience_service">
              <Input id="target_audience_service" name="target_audience" defaultValue={preset.target_audience} placeholder="Who will use what is built?" />
            </Field>
          )}
          <Field label={isSales ? "Commission per sale (₦)" : "Project budget (₦)"} htmlFor="compensation_amount">
            <Input id="compensation_amount" name="compensation_amount" type="number" min={0} step="1" required defaultValue={preset.compensation_amount} placeholder={isSales ? "2000" : "200000"} />
          </Field>
          <Field label={isSales ? "Ambassadors needed" : "Students needed"} htmlFor="target_students">
            <Input id="target_students" name="target_students" type="number" min={1} required defaultValue={preset.target_students} />
          </Field>
          <Field label="Application deadline" htmlFor="deadline">
            <Input id="deadline" name="deadline" type="date" />
          </Field>
          {isSales ? (
            <Field label="Target audience" htmlFor="target_audience">
              <Input id="target_audience" name="target_audience" defaultValue={preset.target_audience} placeholder="Students aged 18-25 into skincare" />
            </Field>
          ) : null}
        </div>

        <Field label="Required skills" hint="Press Enter after each skill. The AI uses these for matching.">
          <SkillsInput
            name="skills"
            defaultValue={preset.skills}
            suggestions={isSales ? ["Sales", "Marketing", "Social Media", "Networking"] : ["React", "UI/UX", "Python", "Graphic Design", "Copywriting"]}
          />
        </Field>

        <Field label="Preferred experience" htmlFor="preferred_experience">
          <Textarea id="preferred_experience" name="preferred_experience" defaultValue={preset.preferred_experience} className="min-h-[80px]" placeholder="Previous sales, marketing or project experience…" />
        </Field>

        {state.error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
            {state.error}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Briefcase className="h-4 w-4" />}
            {pending ? "Publishing…" : "Publish & find matches"}
          </Button>
          <p className="text-xs text-white/40">After publishing, Gemini ranks the best student matches for you.</p>
        </div>
      </form>
    </div>
  );
}
