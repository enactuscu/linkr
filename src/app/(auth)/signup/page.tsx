import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/layout/auth-shell";
import { SignupForm } from "./signup-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const current = await getCurrentUser();
  if (current) redirect(current.profile.role === "business" ? "/business" : "/student");

  const { role } = await searchParams;
  const defaultRole = role === "business" ? "business" : "student";

  return (
    <AuthShell>
      <h1 className="font-display text-3xl font-bold">Create your account</h1>
      <p className="mt-1.5 text-muted">Join LINKR as a student or a business.</p>

      <div className="mt-8">
        <SignupForm defaultRole={defaultRole} />
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
