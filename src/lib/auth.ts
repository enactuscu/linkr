import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Role } from "@/lib/types";

export interface CurrentUser {
  id: string;
  email: string | undefined;
  profile: { id: string; role: Role; full_name: string };
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;
  return { id: user.id, email: user.email, profile: profile as CurrentUser["profile"] };
});

/** Guards a page: redirects to /login, or to the correct dashboard if the role differs. */
export async function requireRole(role: Role) {
  if (!supabaseConfigured()) redirect("/setup");
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  if (current.profile.role !== role) {
    redirect(current.profile.role === "student" ? "/student" : "/business");
  }
  const supabase = await createClient();
  return { supabase, user: current };
}
