import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { BRAND } from "@/lib/brand";

/** Split-screen layout used by /login and /signup. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <aside className="hero-glow relative hidden overflow-hidden border-r border-white/10 bg-navy-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-70" />
        <Link href="/" className="relative">
          <Logo className="h-9" />
        </Link>

        <div className="relative">
          <p className="eyebrow">Student-powered marketplace</p>
          <h2 className="mt-3 max-w-md font-display text-4xl font-bold leading-tight">
            Turn your campus into an <span className="text-brand">income network.</span>
          </h2>
          <p className="mt-4 max-w-md text-muted">{BRAND.heroLine}</p>

          <div className="surface mt-10 max-w-sm p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">GlowSkin Campus Ambassador</p>
                <p className="text-xs text-muted">Covenant University · ₦2,000 per sale</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-bold text-brand ring-1 ring-brand/30">
                <Sparkles className="h-3 w-3" /> 94% match
              </span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[94%] rounded-full bg-brand" />
            </div>
            <p className="mt-3 text-xs text-white/60">
              Strong campus network, sales experience and marketing skills.
            </p>
          </div>
        </div>

        <p className="relative text-sm text-white/40">{BRAND.tagline}</p>
      </aside>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 block lg:hidden">
            <Logo className="h-8" />
          </Link>
          {children}
        </div>
      </section>
    </main>
  );
}
