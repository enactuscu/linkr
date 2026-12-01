"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { flashRedirect, safeReturnTo } from "@/lib/flash";
import { parseSkills } from "@/lib/utils";

const opportunitySchema = z.object({
  type: z.enum(["sales", "service"]),
  title: z.string().trim().min(3, "Please give the opportunity a title (at least 3 characters).").max(160),
  description: z.string().trim().max(4000).default(""),
  university: z.string().trim().max(160).optional(),
  product: z.string().trim().max(160).optional(),
  preferred_experience: z.string().trim().max(1000).optional(),
  target_audience: z.string().trim().max(500).optional(),
  compensation_amount: z.coerce.number({ invalid_type_error: "Enter the compensation amount." }).min(0, "Compensation cannot be negative.").max(1_000_000_000),
  target_students: z.coerce.number().int().min(1, "You need at least 1 student.").max(10000),
  deadline: z.string().optional(),
});

export async function createOpportunity(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const { supabase, user } = await requireRole("business");

  const parsed = opportunitySchema.safeParse({
    type: formData.get("type"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    university: formData.get("university") || undefined,
    product: formData.get("product") || undefined,
    preferred_experience: formData.get("preferred_experience") || undefined,
    target_audience: formData.get("target_audience") || undefined,
    compensation_amount: formData.get("compensation_amount"),
    target_students: formData.get("target_students") || 1,
    deadline: formData.get("deadline") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;

  const { data: created, error } = await supabase
    .from("opportunities")
    .insert({
      business_id: user.id,
      type: v.type,
      title: v.title,
      description: v.description,
      university: v.university ?? null,
      product: v.type === "sales" ? v.product ?? null : null,
      preferred_experience: v.preferred_experience ?? null,
      target_audience: v.target_audience ?? null,
      compensation_type: v.type === "sales" ? "commission" : "fixed",
      compensation_amount: v.compensation_amount,
      target_students: v.target_students,
      deadline: v.deadline || null,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !created) {
    console.error("[createOpportunity]", error);
    return { error: "Could not publish the opportunity. Please try again." };
  }

  const skills = parseSkills(formData.get("skills"));
  if (skills.length > 0) {
    const { error: skillError } = await supabase
      .from("opportunity_skills")
      .insert(skills.map((skill) => ({ opportunity_id: created.id, skill })));
    if (skillError) console.error("[createOpportunity:skills]", skillError);
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  redirect(`/business/opportunities/${created.id}?new=1`);
}

/** Accept or reject an existing application. */
export async function decideApplication(formData: FormData): Promise<void> {
  const { supabase } = await requireRole("business");

  const applicationId = String(formData.get("applicationId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const back = safeReturnTo(formData.get("returnTo"), "/business", "/business");

  if (decision !== "accepted" && decision !== "rejected") flashRedirect(back, "error", "Invalid decision.");

  const { data, error } = await supabase
    .from("applications")
    .update({ status: decision })
    .eq("id", applicationId)
    .select("id, referral_code")
    .maybeSingle();

  if (error || !data) {
    console.error("[decideApplication]", error);
    flashRedirect(back, "error", "Could not update that application.");
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  flashRedirect(
    back,
    "ok",
    decision === "accepted"
      ? data.referral_code
        ? `Student accepted. Referral code ${data.referral_code} generated.`
        : "Student accepted."
      : "Applicant rejected.",
  );
}

/** Accept or reject a candidate from the AI list, even if they haven't applied yet. */
export async function decideCandidate(formData: FormData): Promise<void> {
  const { supabase } = await requireRole("business");

  const opportunityId = String(formData.get("opportunityId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const back = safeReturnTo(formData.get("returnTo"), "/business", `/business/opportunities/${opportunityId}`);

  if (decision !== "accepted" && decision !== "rejected") flashRedirect(back, "error", "Invalid decision.");

  const { data: existing } = await supabase
    .from("applications")
    .select("id")
    .eq("opportunity_id", opportunityId)
    .eq("student_id", studentId)
    .maybeSingle();

  let code: string | null = null;
  if (existing) {
    const { data, error } = await supabase
      .from("applications")
      .update({ status: decision })
      .eq("id", existing.id)
      .select("referral_code")
      .maybeSingle();
    if (error || !data) {
      console.error("[decideCandidate:update]", error);
      flashRedirect(back, "error", "Could not update that candidate.");
    }
    code = data.referral_code;
  } else {
    const { data, error } = await supabase
      .from("applications")
      .insert({ opportunity_id: opportunityId, student_id: studentId, status: decision, message: "Selected directly by the business." })
      .select("referral_code")
      .maybeSingle();
    if (error || !data) {
      console.error("[decideCandidate:insert]", error);
      flashRedirect(back, "error", "Could not select that candidate.");
    }
    code = data.referral_code;
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  flashRedirect(
    back,
    "ok",
    decision === "accepted" ? (code ? `Student selected. Referral code ${code} generated.` : "Student selected.") : "Candidate rejected.",
  );
}

export async function recordSale(formData: FormData): Promise<void> {
  const { supabase } = await requireRole("business");

  const applicationId = String(formData.get("applicationId") ?? "");
  const quantity = Math.max(1, Math.min(100, parseInt(String(formData.get("quantity") ?? "1"), 10) || 1));
  const back = safeReturnTo(formData.get("returnTo"), "/business", "/business");

  const { data, error } = await supabase.rpc("record_sale", { p_application_id: applicationId, p_quantity: quantity });
  if (error) {
    console.error("[recordSale]", error);
    flashRedirect(back, "error", error.message.includes("not allowed") ? "You can only record sales on your own campaigns." : "Could not record the sale.");
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  const amount = Number((data as { amount?: number } | null)?.amount ?? 0);
  flashRedirect(back, "ok", `Recorded ${quantity} sale${quantity > 1 ? "s" : ""} (₦${amount.toLocaleString("en-NG")} commission).`);
}

export async function completeService(formData: FormData): Promise<void> {
  const { supabase } = await requireRole("business");

  const applicationId = String(formData.get("applicationId") ?? "");
  const back = safeReturnTo(formData.get("returnTo"), "/business", "/business");

  const { error } = await supabase.rpc("complete_service", { p_application_id: applicationId });
  if (error) {
    console.error("[completeService]", error);
    flashRedirect(back, "error", "Could not mark the project as complete.");
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  flashRedirect(back, "ok", "Project marked as completed and the payout was logged.");
}

export async function setOpportunityStatus(formData: FormData): Promise<void> {
  const { supabase } = await requireRole("business");

  const opportunityId = String(formData.get("opportunityId") ?? "");
  const status = String(formData.get("status") ?? "") === "closed" ? "closed" : "open";
  const back = safeReturnTo(formData.get("returnTo"), "/business", "/business/opportunities");

  const { error } = await supabase.from("opportunities").update({ status }).eq("id", opportunityId);
  if (error) {
    console.error("[setOpportunityStatus]", error);
    flashRedirect(back, "error", "Could not update the opportunity.");
  }

  revalidatePath("/business", "layout");
  revalidatePath("/student", "layout");
  flashRedirect(back, "ok", status === "closed" ? "Opportunity closed." : "Opportunity reopened.");
}

export async function updateBusinessProfile(formData: FormData): Promise<void> {
  const { supabase, user } = await requireRole("business");

  const name = String(formData.get("business_name") ?? "").trim().slice(0, 160);
  const logo = String(formData.get("logo_url") ?? "").trim();
  if (!name) flashRedirect("/business/profile", "error", "Please enter your business name.");
  if (logo && !/^https?:\/\//i.test(logo)) flashRedirect("/business/profile", "error", "Logo must be a web link (https://…).");

  const { error } = await supabase
    .from("business_profiles")
    .update({
      business_name: name,
      industry: String(formData.get("industry") ?? "").trim().slice(0, 120) || null,
      description: String(formData.get("description") ?? "").trim().slice(0, 2000) || null,
      location: String(formData.get("location") ?? "").trim().slice(0, 160) || null,
      logo_url: logo || null,
    })
    .eq("id", user.id);

  if (error) {
    console.error("[updateBusinessProfile]", error);
    flashRedirect("/business/profile", "error", "Could not save your profile. Please try again.");
  }

  revalidatePath("/business", "layout");
  flashRedirect("/business/profile", "ok", "Business profile saved.");
}
