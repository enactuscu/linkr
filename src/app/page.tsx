import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  GraduationCap,
  Link2,
  Rocket,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: BriefcaseBusiness, title: "Post", body: "A business posts a campus sales campaign or a digital project." },
  { icon: Sparkles, title: "Match", body: "Gemini AI ranks the best-fit students and recommends the right opportunities." },
  { icon: Users, title: "Select", body: "Students apply. The business accepts. Ambassadors get a referral code." },
  { icon: Wallet, title: "Earn", body: "Students earn commission per sale or a project payment, and build a portfolio." },
];

export default function LandingPage() {
  return (
    <div className="overflow-x-hidden">
      {/* ---------- Nav ---------- */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-navy-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" aria-label="LINKR home">
            <Logo className="h-8" />
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted md:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#students" className="hover:text-white">For Students</a>
            <a href="#businesses" className="hover:text-white">For Businesses</a>
            <a href="#ai" className="hover:text-white">AI Matching</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Sign in
            </Link>
            <Link href="/signup" className={buttonVariants({ size: "sm" })}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- Hero ---------- */}
      <section className="hero-glow relative">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-24 pt-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3.5 py-1.5 text-xs font-semibold text-brand">
              <Sparkles className="h-3.5 w-3.5" /> AI-matched student marketplace
            </span>
            <h1 className="mt-6 font-display text-6xl font-bold leading-[0.95] tracking-tight sm:text-7xl lg:text-[5.5rem]">
              LINK<span className="text-brand">R</span>
            </h1>
            <p className="mt-5 font-display text-2xl font-semibold leading-snug text-white/90 sm:text-3xl">
              {BRAND.tagline}
            </p>
            <p className="mt-5 max-w-xl text-lg text-muted">{BRAND.heroLine}</p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/signup?role=student" className={buttonVariants({ size: "lg" })}>
                <Search className="h-[18px] w-[18px]" /> Find Opportunities
              </Link>
              <Link href="/signup?role=business" className={buttonVariants({ variant: "outline", size: "lg" })}>
                <BriefcaseBusiness className="h-[18px] w-[18px]" /> Hire Student Talent
              </Link>
            </div>

            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {["Commission or fixed pay", "Verified student experience", "Built for campuses"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand" /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Product preview */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-6 rounded-[2rem] bg-brand/10 blur-3xl" />
            <div className="relative space-y-4">
              <div className="surface animate-floaty p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand">Campus Sales</p>
                    <h3 className="mt-1 font-display text-xl font-bold">GlowSkin Campus Ambassador</h3>
                    <p className="mt-1 text-sm text-muted">Covenant University</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand/15 px-3 py-1.5 text-sm font-bold text-brand ring-1 ring-brand/30">
                    <Sparkles className="h-3.5 w-3.5" /> 94% match
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  {[
                    ["₦2,000", "per sale"],
                    ["25", "ambassadors"],
                    ["Open", "now"],
                  ].map(([v, l]) => (
                    <div key={l} className="surface-soft px-2 py-3">
                      <p className="font-display text-lg font-bold">{v}</p>
                      <p className="text-[11px] uppercase tracking-wide text-muted">{l}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex h-11 items-center justify-center rounded-xl bg-brand font-semibold text-navy-900">
                  Apply
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="surface p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Sales</p>
                  <p className="mt-2 font-display text-3xl font-bold">8</p>
                  <p className="text-xs text-white/45">successful sales</p>
                </div>
                <div className="surface border-brand/30 bg-gradient-to-br from-brand/15 to-navy-800 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Earned</p>
                  <p className="mt-2 font-display text-3xl font-bold text-brand">₦16,000</p>
                  <p className="text-xs text-white/45">in commission</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Problem strip ---------- */}
      <section className="border-y border-white/10 bg-navy-950/60">
        <div className="mx-auto max-w-6xl px-5 py-16 text-center sm:px-8">
          <h2 className="mx-auto max-w-3xl font-display text-3xl font-bold leading-tight sm:text-4xl">
            The opportunity isn’t missing. <span className="text-brand">The connection is.</span>
          </h2>
          <div className="mx-auto mt-10 grid max-w-4xl items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
            <div className="surface p-6 text-left">
              <p className="eyebrow">Small businesses</p>
              <p className="mt-3 text-lg font-semibold">Need customers and affordable talent, but can’t reach campuses.</p>
            </div>
            <div className="flex items-center justify-center text-brand">
              <Link2 className="h-8 w-8" />
            </div>
            <div className="surface p-6 text-left">
              <p className="eyebrow">Students</p>
              <p className="mt-3 text-lg font-semibold">Need income and experience, and already have the skills and networks.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-8">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">From opportunity to income</h2>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="surface relative p-6">
              <span className="absolute right-5 top-5 font-display text-5xl font-bold text-white/5">{i + 1}</span>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- For students / businesses ---------- */}
      <section className="mx-auto grid max-w-6xl gap-6 px-5 pb-24 sm:px-8 lg:grid-cols-2">
        <div id="students" className="surface scroll-mt-24 p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-navy-900">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h3 className="mt-5 font-display text-2xl font-bold">For Students</h3>
          <p className="mt-2 text-muted">Turn your skills and your campus network into income and real experience.</p>
          <ul className="mt-6 space-y-3 text-sm">
            {[
              "Discover paid campus sales and digital projects",
              "Get AI-recommended opportunities with a match score",
              "Receive a unique referral code and track every sale",
              "Build verified experience and a portfolio",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <BadgeCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand" /> {t}
              </li>
            ))}
          </ul>
          <Link href="/signup?role=student" className={cn(buttonVariants(), "mt-8")}>
            Join as a student <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div id="businesses" className="surface scroll-mt-24 p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-navy-900">
            <BriefcaseBusiness className="h-6 w-6" />
          </div>
          <h3 className="mt-5 font-display text-2xl font-bold">For Businesses</h3>
          <p className="mt-2 text-muted">Reach campuses and hire affordable student talent, and pay for results.</p>
          <ul className="mt-6 space-y-3 text-sm">
            {[
              "Post sales campaigns, ambassador roles and digital projects",
              "See AI-ranked student candidates with clear reasons",
              "Accept ambassadors and record every successful sale",
              "Lower-cost customer acquisition than traditional ads",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <BadgeCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand" /> {t}
              </li>
            ))}
          </ul>
          <Link href="/signup?role=business" className={cn(buttonVariants({ variant: "outline" }), "mt-8")}>
            Hire student talent <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ---------- AI matching ---------- */}
      <section id="ai" className="relative scroll-mt-20 border-y border-white/10 bg-navy-950/60">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2">
          <div>
            <p className="eyebrow">AI matching</p>
            <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">AI makes the right match.</h2>
            <p className="mt-4 max-w-lg text-muted">
              Not a chatbot. LINKR uses Google Gemini as its matching engine: it compares what a business needs with each
              student’s skills, campus, experience and sales record, then explains every score.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Business view: best student matches, ranked with reasons",
                "Student view: “Recommended for you” opportunities",
                "Scores are saved, so the app stays fast and reliable",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Sparkles className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand" /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="surface p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Best student matches</p>
            <div className="mt-5 space-y-5">
              {[
                ["Emmanuel", 94, "Strong campus network + sales experience + marketing skills"],
                ["Sarah", 91, "Marketing background and active in two student societies"],
                ["Daniel", 87, "Good social reach, less direct sales experience"],
              ].map(([name, score, why], i) => (
                <div key={name as string}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-navy-900",
                          i === 0 ? "bg-brand" : i === 1 ? "bg-slate-300" : "bg-orange-300",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="font-semibold">{name}</span>
                    </div>
                    <span className="font-display text-lg font-bold text-brand">{score}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-white/55">{why}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] text-white/35">Illustrative example. Real scores are generated live by Gemini.</p>
          </div>
        </div>
      </section>

      {/* ---------- Impact ---------- */}
      <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
        <p className="eyebrow">Impact</p>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold sm:text-4xl">
          A marketplace that grows when students succeed.
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            { icon: TrendingUp, title: "Businesses", body: "Lower-cost customer acquisition plus access to student talent." },
            { icon: GraduationCap, title: "Students", body: "Income, real-world experience and a verified portfolio." },
            { icon: Rocket, title: "LINKR", body: "Transaction-based revenue on a marketplace that scales campus by campus." },
          ].map((c) => (
            <div key={c.title} className="surface p-6">
              <c.icon className="h-6 w-6 text-brand" />
              <h3 className="mt-4 font-display text-xl font-bold">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-muted">
          Start with one campus → expand across universities → build a student economic network.
        </p>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-5 pb-24 sm:px-8">
        <div className="hero-glow relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/10 bg-navy-800 px-6 py-16 text-center sm:px-12">
          <Logo variant="icon" className="mx-auto h-14 w-14" />
          <h2 className="mx-auto mt-6 max-w-2xl font-display text-3xl font-bold sm:text-5xl">
            Turn your campus into an opportunity.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted">{BRAND.tagline}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup?role=student" className={buttonVariants({ size: "lg" })}>
              Find Opportunities
            </Link>
            <Link href="/signup?role=business" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Hire Student Talent
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-white/45 sm:px-8">
          <Logo className="h-6" />
          <p>© {new Date().getFullYear()} LINKR · {BRAND.tagline}</p>
        </div>
      </footer>
    </div>
  );
}
