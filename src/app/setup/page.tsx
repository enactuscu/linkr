import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { adminConfigured, supabaseConfigured } from "@/lib/supabase/env";

export const metadata = { title: "Setup required" };
export const dynamic = "force-dynamic";

export default function SetupPage() {
  const checks = [
    {
      ok: supabaseConfigured(),
      title: "Supabase URL and anon key",
      vars: "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY",
    },
    {
      ok: adminConfigured(),
      title: "Supabase service-role key (server only)",
      vars: "SUPABASE_SERVICE_ROLE_KEY",
    },
    {
      ok: !!process.env.NEXT_PUBLIC_API_URL?.trim(),
      title: "AI service URL (Railway)",
      vars: "NEXT_PUBLIC_API_URL (falls back to http://localhost:4000)",
    },
  ];

  return (
    <main className="hero-glow mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <Logo className="h-9" />
      <h1 className="mt-10 font-display text-4xl font-bold">Almost there — add your credentials</h1>
      <p className="mt-3 text-muted">
        LINKR needs a Supabase project and a Gemini API key. Copy <code className="rounded bg-white/10 px-1.5">.env.example</code>{" "}
        to <code className="rounded bg-white/10 px-1.5">.env.local</code>, fill in the values, then restart the dev server.
      </p>

      <ul className="surface mt-8 divide-y divide-white/10">
        {checks.map((c) => (
          <li key={c.title} className="flex items-start gap-3 p-4">
            {c.ok ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            ) : (
              <Circle className="mt-0.5 h-5 w-5 shrink-0 text-white/30" />
            )}
            <div>
              <p className="font-semibold">{c.title}</p>
              <p className="mt-0.5 font-mono text-xs text-muted">{c.vars}</p>
            </div>
            <span className={"ml-auto text-xs font-semibold " + (c.ok ? "text-brand" : "text-amber-300")}>
              {c.ok ? "Detected" : "Missing"}
            </span>
          </li>
        ))}
      </ul>

      <ol className="mt-8 list-decimal space-y-2 pl-5 text-sm text-white/80">
        <li>Create a project at supabase.com and run the 4 files in <code>supabase/migrations</code> in the SQL editor.</li>
        <li>Copy the Project URL, anon key and service-role key into <code>.env.local</code>.</li>
        <li>Create a Gemini key at aistudio.google.com/apikey and add it as <code>GEMINI_API_KEY</code> (used by the AI service).</li>
        <li>Run <code>npm run seed</code> to load the demo data, then run <code>npm run dev</code> and <code>npm run dev:api</code>.</li>
      </ol>

      <Link href="/" className="mt-10 text-sm font-semibold text-brand hover:underline">
        ← Back to the landing page
      </Link>
    </main>
  );
}
