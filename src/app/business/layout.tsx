import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth";

// Always render per request: pages depend on the signed-in user's session.
export const dynamic = "force-dynamic";

export default async function BusinessLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireRole("business");
  const { data: bp } = await supabase
    .from("business_profiles")
    .select("business_name, industry, logo_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <AppShell
      role="business"
      name={bp?.business_name ?? user.profile.full_name}
      subtitle={bp?.industry ?? "Business"}
      avatarUrl={bp?.logo_url}
    >
      {children}
    </AppShell>
  );
}
