import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth";

// Always render per request: pages depend on the signed-in user's session.
export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireRole("student");
  const { data: sp } = await supabase
    .from("student_profiles")
    .select("university, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <AppShell role="student" name={user.profile.full_name} subtitle={sp?.university} avatarUrl={sp?.avatar_url}>
      {children}
    </AppShell>
  );
}
