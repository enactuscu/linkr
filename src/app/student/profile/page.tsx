/* eslint-disable @typescript-eslint/no-explicit-any */
import { Star } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Avatar, Flash, PageHeader, StatCard } from "@/components/shared/bits";
import { SkillsInput } from "@/components/forms/skills-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { updateStudentProfile } from "../actions";
import { formatNaira } from "@/lib/utils";

export const metadata = { title: "Profile" };

const SKILL_SUGGESTIONS = ["Sales", "Marketing", "Social Media", "React", "UI/UX", "Copywriting", "Photography", "Graphic Design", "Python"];

export default async function StudentProfile({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("student");

  const [{ data: sp }, skillsRes, salesRes, earnRes] = await Promise.all([
    supabase.from("student_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("student_skills").select("skill").eq("student_id", user.id),
    supabase.from("sales").select("id", { count: "exact", head: true }).eq("student_id", user.id),
    supabase.from("earnings").select("amount").eq("student_id", user.id),
  ]);

  const skills = ((skillsRes.data ?? []) as any[]).map((s) => s.skill as string);
  const earned = ((earnRes.data ?? []) as any[]).reduce((s, e) => s + Number(e.amount), 0);

  return (
    <>
      <PageHeader title="Profile" subtitle="Businesses and the AI matching engine use this to find you." />
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4">
          <div className="surface flex flex-col items-center p-6 text-center">
            <Avatar name={user.profile.full_name} src={sp?.avatar_url} size="xl" />
            <h2 className="mt-4 font-display text-xl font-bold">{user.profile.full_name}</h2>
            <p className="text-sm text-muted">{sp?.university ?? "Add your university"}</p>
            {sp?.department ? <p className="text-xs text-white/40">{sp.department}</p> : null}
            <p className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand">
              <Star className="h-4 w-4 fill-brand" /> {Number(sp?.rating ?? 0).toFixed(1)} rating
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Done" value={sp?.completed_opportunities ?? 0} />
            <StatCard label="Sales" value={salesRes.count ?? 0} />
            <StatCard label="Earned" value={<span className="text-xl">{formatNaira(earned)}</span>} />
          </div>
        </aside>

        <form action={updateStudentProfile} className="surface space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name" htmlFor="full_name">
              <Input id="full_name" name="full_name" defaultValue={user.profile.full_name} required />
            </Field>
            <Field label="University" htmlFor="university">
              <Input id="university" name="university" defaultValue={sp?.university ?? ""} placeholder="Covenant University" />
            </Field>
            <Field label="Department" htmlFor="department">
              <Input id="department" name="department" defaultValue={sp?.department ?? ""} placeholder="Computer Science" />
            </Field>
            <Field label="Campus network size" htmlFor="campus_network_size" hint="Roughly how many students you can reach (groups, classmates, societies).">
              <Input id="campus_network_size" name="campus_network_size" type="number" min={0} defaultValue={sp?.campus_network_size ?? 0} />
            </Field>
          </div>

          <Field label="Skills" hint="Press Enter after each skill.">
            <SkillsInput name="skills" defaultValue={skills} suggestions={SKILL_SUGGESTIONS} />
          </Field>
          <Field label="Interests">
            <SkillsInput name="interests" defaultValue={sp?.interests ?? []} placeholder="e.g. Beauty, Fashion, Tech" />
          </Field>
          <Field label="Experience" htmlFor="experience">
            <Textarea id="experience" name="experience" defaultValue={sp?.experience ?? ""} placeholder="Previous sales, internships, projects, campus leadership…" />
          </Field>
          <Field label="Profile photo link (optional)" htmlFor="avatar_url">
            <Input id="avatar_url" name="avatar_url" type="url" defaultValue={sp?.avatar_url ?? ""} placeholder="https://…" />
          </Field>

          <SubmitButton size="lg" pendingText="Saving…">
            Save profile
          </SubmitButton>
        </form>
      </div>
    </>
  );
}
