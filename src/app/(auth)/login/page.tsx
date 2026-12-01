import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, GraduationCap, Zap } from "lucide-react";
import { AuthShell } from "@/components/layout/auth-shell";
import { demoLogin } from "@/app/auth/actions";
import { LoginForm } from "./login-form";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_ACCOUNTS, demoModeEnabled } from "@/lib/demo";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const current = await getCurrentUser();
  if (current) redirect(current.profile.role === "business" ? "/business" : "/student");

  const { error } = await searchParams;
  const showDemo = demoModeEnabled();
  const businesses = DEMO_ACCOUNTS.filter((a) => a.role === "business");
  const students = DEMO_ACCOUNTS.filter((a) => a.role === "student").slice(0, 3);

  return (
    <AuthShell>
      <h1 className="font-display text-3xl font-bold">Welcome back</h1>
      <p className="mt-1.5 text-muted">Sign in to your LINKR account.</p>

      <div className="mt-8">
        {error === "demo" ? (
          <div className="mb-4 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
            Demo accounts were not found. Run <code className="rounded bg-black/30 px-1.5 py-0.5">npm run seed</code> first
            (see the README).
          </div>
        ) : null}
        <LoginForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        New to LINKR?{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>

      {showDemo ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
            <Zap className="h-3.5 w-3.5" /> Demo login · one click
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
                <Building2 className="h-3.5 w-3.5" /> Businesses
              </p>
              <div className="flex flex-wrap gap-2">
                {businesses.map((a) => (
                  <form key={a.key} action={demoLogin}>
                    <input type="hidden" name="key" value={a.key} />
                    <button className="rounded-lg border border-white/10 bg-navy-700/60 px-3 py-2 text-sm font-semibold hover:border-brand/50 hover:bg-navy-700">
                      {a.label}
                    </button>
                  </form>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
                <GraduationCap className="h-3.5 w-3.5" /> Students
              </p>
              <div className="flex flex-wrap gap-2">
                {students.map((a) => (
                  <form key={a.key} action={demoLogin}>
                    <input type="hidden" name="key" value={a.key} />
                    <button className="rounded-lg border border-white/10 bg-navy-700/60 px-3 py-2 text-sm font-semibold hover:border-brand/50 hover:bg-navy-700">
                      {a.label}
                    </button>
                  </form>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AuthShell>
  );
}
