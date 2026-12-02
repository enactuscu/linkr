"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { demoPassword, getDemoAccount } from "@/lib/demo";

export interface AuthState {
  error?: string;
  message?: string;
}

async function redirectByRole(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<never> {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  redirect(data?.role === "business" ? "/business" : "/student");
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!supabaseConfigured()) redirect("/setup");

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Incorrect email or password." };

  return redirectByRole(supabase, data.user.id);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!supabaseConfigured()) redirect("/setup");

  const role = String(formData.get("role") ?? "student");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const university = String(formData.get("university") ?? "").trim();
  const businessName = String(formData.get("business_name") ?? "").trim();

  if (role !== "student" && role !== "business") return { error: "Choose whether you are a student or a business." };
  if (!fullName) return { error: "Please enter your name." };
  if (role === "business" && !businessName) return { error: "Please enter your business name." };
  if (!email) return { error: "Please enter your email address." };
  if (password.length < 8) return { error: "Your password must be at least 8 characters." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        role,
        full_name: fullName,
        university: role === "student" ? university : undefined,
        business_name: role === "business" ? businessName : undefined,
      },
    },
  });

  if (error) return { error: error.message };
  if (!data.session || !data.user) {
    return { message: "Account created. Check your email and confirm your address, then sign in." };
  }
  return redirectByRole(supabase, data.user.id);
}

/** One-click login for the seeded demo accounts (see `npm run seed`). */
export async function demoLogin(formData: FormData): Promise<void> {
  if (!supabaseConfigured()) redirect("/setup");

  const account = getDemoAccount(String(formData.get("key") ?? ""));
  if (!account) redirect("/login?error=demo");
  const password = demoPassword();
  if (!password) redirect("/login?error=demo");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: account.email,
    password,
  });
  if (error || !data.user) redirect("/login?error=demo");

  await redirectByRole(supabase, data.user.id);
}

export async function signOut(): Promise<void> {
  if (supabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
