"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { flashRedirect } from "@/lib/flash";
import { parseSkills } from "@/lib/utils";

export async function applyToOpportunity(formData: FormData): Promise<void> {
  const { supabase, user } = await requireRole("student");

  const opportunityId = String(formData.get("opportunityId") ?? "");
  const message = String(formData.get("message") ?? "").trim().slice(0, 1000);
  const back = `/student/opportunities/${opportunityId}`;

  if (!/^[0-9a-f-]{36}$/i.test(opportunityId)) redirect("/student/opportunities");

  const { data: opp } = await supabase
    .from("opportunities")
    .select("id, status")
    .eq("id", opportunityId)
    .maybeSingle();
  if (!opp) redirect("/student/opportunities");
  if (opp.status !== "open") flashRedirect(back, "error", "This opportunity is no longer open.");

  const { error } = await supabase.from("applications").insert({
    opportunity_id: opportunityId,
    student_id: user.id,
    message: message || null,
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") flashRedirect(back, "error", "You have already applied to this opportunity.");
    console.error("[applyToOpportunity]", error);
    flashRedirect(back, "error", "Could not submit your application. Please try again.");
  }

  revalidatePath("/student", "layout");
  flashRedirect(back, "ok", "Application sent! The business will review it shortly.");
}

export async function updateStudentProfile(formData: FormData): Promise<void> {
  const { supabase, user } = await requireRole("student");

  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const avatar = String(formData.get("avatar_url") ?? "").trim();
  const network = Math.max(0, Math.min(1_000_000, parseInt(String(formData.get("campus_network_size") ?? "0"), 10) || 0));

  if (!fullName) flashRedirect("/student/profile", "error", "Please enter your name.");
  if (avatar && !/^https?:\/\//i.test(avatar)) flashRedirect("/student/profile", "error", "Profile photo must be a web link (https://…).");

  const skills = parseSkills(formData.get("skills"));
  const interests = parseSkills(formData.get("interests"));

  const { error: e1 } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id);
  const { error: e2 } = await supabase
    .from("student_profiles")
    .update({
      university: String(formData.get("university") ?? "").trim().slice(0, 160) || null,
      department: String(formData.get("department") ?? "").trim().slice(0, 160) || null,
      experience: String(formData.get("experience") ?? "").trim().slice(0, 2000) || null,
      avatar_url: avatar || null,
      campus_network_size: network,
      interests,
    })
    .eq("id", user.id);

  // Replace the skill list.
  const { error: e3 } = await supabase.from("student_skills").delete().eq("student_id", user.id);
  let e4 = null;
  if (skills.length > 0) {
    const res = await supabase.from("student_skills").insert(skills.map((skill) => ({ student_id: user.id, skill })));
    e4 = res.error;
  }

  if (e1 || e2 || e3 || e4) {
    console.error("[updateStudentProfile]", e1 ?? e2 ?? e3 ?? e4);
    flashRedirect("/student/profile", "error", "Could not save your profile. Please try again.");
  }

  revalidatePath("/student", "layout");
  flashRedirect("/student/profile", "ok", "Profile saved. Your AI matches will refresh with the new details.");
}
