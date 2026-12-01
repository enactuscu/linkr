import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftRight, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/shared/bits";
import { NavLinks, type NavItem } from "./nav-links";
import { demoLogin, signOut } from "@/app/auth/actions";
import { demoModeEnabled } from "@/lib/demo";

const STUDENT_NAV: NavItem[] = [
  { href: "/student", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/student/opportunities", label: "Opportunities", icon: "opportunities" },
  { href: "/student/applications", label: "Applications", icon: "applications" },
  { href: "/student/my-work", label: "My Work", icon: "work" },
  { href: "/student/earnings", label: "Earnings", icon: "earnings" },
  { href: "/student/profile", label: "Profile", icon: "profile" },
];

const BUSINESS_NAV: NavItem[] = [
  { href: "/business", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/business/opportunities", label: "Opportunities", icon: "opportunities" },
  { href: "/business/applicants", label: "Applicants", icon: "applicants" },
  { href: "/business/create", label: "Create Opportunity", icon: "create" },
  { href: "/business/analytics", label: "Analytics", icon: "analytics" },
  { href: "/business/profile", label: "Profile", icon: "profile" },
];

export function AppShell({
  role,
  name,
  subtitle,
  avatarUrl,
  children,
}: {
  role: "student" | "business";
  name: string;
  subtitle?: string | null;
  avatarUrl?: string | null;
  children: ReactNode;
}) {
  const items = role === "student" ? STUDENT_NAV : BUSINESS_NAV;
  const home = role === "student" ? "/student" : "/business";
  const demo = demoModeEnabled();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-white/10 bg-navy-950/70 p-5 lg:flex">
        <Link href={home} className="px-2 py-1">
          <Logo className="h-8" />
        </Link>
        <p className="mt-6 px-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35">
          {role === "student" ? "Student" : "Business"}
        </p>
        <div className="mt-2">
          <NavLinks items={items} orientation="vertical" />
        </div>

        <div className="mt-auto space-y-3">
          {demo ? (
            <form action={demoLogin}>
              <input type="hidden" name="key" value={role === "student" ? "glowskin" : "emmanuel"} />
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-xl border border-dashed border-brand/30 bg-brand/5 px-3 py-2.5 text-left text-xs font-semibold text-brand transition-colors hover:bg-brand/10"
                title="Demo mode: instantly switch to the other side of the marketplace"
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0" />
                {role === "student" ? "Demo: switch to Business (GlowSkin)" : "Demo: switch to Student (Emmanuel)"}
              </button>
            </form>
          ) : null}
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted transition-colors hover:bg-white/5 hover:text-white"
            >
              <LogOut className="h-[18px] w-[18px]" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-900/85 backdrop-blur">
          <div className="flex items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <Link href={home} className="lg:hidden">
              <Logo className="h-7" />
            </Link>
            <div className="hidden text-sm text-muted lg:block">
              {role === "student" ? "Student workspace" : "Business workspace"}
            </div>
            <div className="flex items-center gap-3">
              {demo ? (
                <form action={demoLogin} className="lg:hidden">
                  <input type="hidden" name="key" value={role === "student" ? "glowskin" : "emmanuel"} />
                  <button
                    type="submit"
                    className="rounded-lg border border-dashed border-brand/30 px-2.5 py-1.5 text-xs font-semibold text-brand"
                  >
                    Switch
                  </button>
                </form>
              ) : null}
              <Link href={`${home}/profile`} className="flex items-center gap-3 rounded-xl px-2 py-1 hover:bg-white/5">
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold leading-tight">{name}</p>
                  {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
                </div>
                <Avatar name={name} src={avatarUrl} size="md" />
              </Link>
              <form action={signOut} className="lg:hidden">
                <button type="submit" aria-label="Sign out" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white">
                  <LogOut className="h-5 w-5" />
                </button>
              </form>
            </div>
          </div>
          <div className="px-5 pb-3 sm:px-8 lg:hidden">
            <NavLinks items={items} orientation="horizontal" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
