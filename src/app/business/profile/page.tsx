/* eslint-disable @typescript-eslint/no-explicit-any */
import { Star } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { updateBusinessProfile } from "../actions";
import { Avatar, Flash, PageHeader, StatCard } from "@/components/shared/bits";
import { SubmitButton } from "@/components/shared/submit-button";
import { Field, Input, Textarea } from "@/components/ui/form";

export const metadata = { title: "Business profile" };

export default async function BusinessProfile({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireRole("business");

  const [{ data: bp }, oppRes] = await Promise.all([
    supabase.from("business_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("business_id", user.id),
  ]);

  return (
    <>
      <PageHeader title="Business profile" subtitle="Students see this when they browse your opportunities." />
      {ok ? <Flash tone="success">{ok}</Flash> : null}
      {error ? <Flash tone="error">{error}</Flash> : null}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4">
          <div className="surface flex flex-col items-center p-6 text-center">
            <Avatar name={bp?.business_name ?? user.profile.full_name} src={bp?.logo_url} size="xl" />
            <h2 className="mt-4 font-display text-xl font-bold">{bp?.business_name}</h2>
            <p className="text-sm text-muted">{bp?.industry ?? "Add your industry"}</p>
            {bp?.location ? <p className="text-xs text-white/40">{bp.location}</p> : null}
            <p className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand">
              <Star className="h-4 w-4 fill-brand" /> {Number(bp?.rating ?? 0).toFixed(1)} rating
            </p>
          </div>
          <StatCard label="Opportunities posted" value={oppRes.count ?? 0} />
        </aside>

        <form action={updateBusinessProfile} className="surface space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Business name" htmlFor="business_name">
              <Input id="business_name" name="business_name" defaultValue={bp?.business_name ?? ""} required />
            </Field>
            <Field label="Industry" htmlFor="industry">
              <Input id="industry" name="industry" defaultValue={bp?.industry ?? ""} placeholder="Beauty & skincare" />
            </Field>
            <Field label="Location" htmlFor="location">
              <Input id="location" name="location" defaultValue={bp?.location ?? ""} placeholder="Lagos, Nigeria" />
            </Field>
            <Field label="Logo link (optional)" htmlFor="logo_url">
              <Input id="logo_url" name="logo_url" type="url" defaultValue={bp?.logo_url ?? ""} placeholder="https://…" />
            </Field>
          </div>
          <Field label="About your business" htmlFor="description">
            <Textarea id="description" name="description" defaultValue={bp?.description ?? ""} placeholder="What do you sell or build, and who are your customers?" />
          </Field>
          <SubmitButton size="lg" pendingText="Saving…">
            Save profile
          </SubmitButton>
        </form>
      </div>
    </>
  );
}
