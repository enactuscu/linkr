# LINKR — Connecting talent, businesses and opportunity

LINKR is an AI-matched marketplace that connects **small businesses** with **university students**.
Businesses post campus sales campaigns (commission per sale) or digital projects (fixed budget).
**Google Gemini** ranks the best students for each opportunity and recommends the best opportunities to each student.
Accepted ambassadors get a referral code; every recorded sale turns into tracked earnings.

> Hackathon MVP. Payments are **tracked, not processed** (no real money moves).

## Core demo flow

Business creates opportunity → Gemini matches students → Student sees "Recommended for you" → Student applies → Business accepts → Student sees accepted work (with referral code) → Business records sales → Earnings update.

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| UI | Tailwind CSS + hand-written shadcn-style components, lucide-react |
| Database / Auth | Supabase (Postgres, Auth, Row Level Security) |
| AI | Google Gemini via `@google/genai` (default model `gemini-3.5-flash-lite`, set by `GEMINI_MODEL`) |
| Hosting | Web app on **Netlify**, AI service (`server/`) on **Railway** |

## Architecture

```
Browser ──► Netlify: Next.js app (pages, sign-in, server actions) ──► Supabase
   │
   └──────► Railway: AI service (server/, plain Node) ──► Gemini + Supabase
```

Only the AI service calls Gemini. Gemini calls can take up to ~45 s, longer than Netlify functions allow (10–26 s), so they run on a long-lived Railway server. The browser calls it directly with the user's Supabase access token (`Authorization: Bearer …`); the service verifies it with Supabase and queries as that user, so Row Level Security still applies.

## Where AI is called

- `src/lib/gemini.ts` → `generateJson()` — the **only** place the Gemini API is called (structured JSON output with a response schema).
- `src/lib/matching.ts` — builds prompts, validates with zod, clamps scores 0–100, caches in `ai_matches` (keyed by a hash of the student + opportunity data, so only changed pairs are re-scored).
- `server/index.ts` + `server/handlers.ts` — the Railway AI service:
  - `POST /ai/match-students` — business → ranked students.
  - `POST /ai/recommend-opportunities` — student → ranked opportunities.
  - `GET /health` — health check.
- `src/lib/ai-api.ts` — how the browser calls the service.

Scores are **always live Gemini output**. Nothing is faked: if Gemini fails or the key is missing, the app shows a clear message and any previously saved results. The 94/91/87 numbers in the pitch deck and landing mock-up are illustrative; real scores will differ.

## Setup (≈10 minutes)

### 1. Install
```bash
npm install
cp .env.example .env.local
```

### 2. Supabase
1. Create a project at https://supabase.com.
2. **SQL Editor** → paste and run `supabase/setup-all.sql` (this is migrations `0001`–`0005` combined). Or run the five files in `supabase/migrations/` in order.
3. **Authentication → Providers → Email** → turn **off "Confirm email"** (so sign-up and demo logins work instantly).
4. **Project Settings → API**: copy the values into `.env.local`.

### 3. Gemini
Create a key at https://aistudio.google.com/apikey and put it in `.env.local`.

### 4. Where credentials go (`.env.local`, never committed)

| Variable | Where to find it | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon public key | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → service_role key | **no (server only)** |
| `GEMINI_API_KEY` | Google AI Studio | **no (server only)** |
| `GEMINI_MODEL` | optional, default `gemini-3.5-flash-lite` | no |
| `DEMO_USER_PASSWORD` | any password for the demo accounts | no |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your Netlify URL in production | yes |
| `NEXT_PUBLIC_DEMO_MODE` | `true` shows one-click demo logins | yes |
| `NEXT_PUBLIC_API_URL` | AI service URL (Railway); `http://localhost:4000` locally | yes |
| `ALLOWED_ORIGINS` | AI service only: comma-separated web origins allowed to call it | no |

Until Supabase variables are set, the app shows the landing page and a `/setup` checklist.

### 5. Seed demo data
```bash
npm run seed
```
Creates 9 demo accounts (password = `DEMO_USER_PASSWORD`), businesses **GlowSkin**, **CampusBites**, **TechNova**, students **Emmanuel**, **Sarah**, **Daniel** (+ Grace, Tobi, Amaka) at Covenant University, 5 opportunities, sample applications and sales. If `GEMINI_API_KEY` is set it also runs real Gemini scoring. Safe to re-run.

### 6. Run (two terminals)
```bash
npm run dev       # web app      http://localhost:3000
npm run dev:api   # AI service   http://localhost:4000
```

## Deploy

Both deploy from the same GitHub repo (`.env.local` is git-ignored). Deploy the AI service first so you have its URL.

### AI service → Railway
1. Railway → **New Project** → **Deploy from GitHub repo** → pick this repo. `railway.json` sets the start command (`npm run start:api`) and the `/health` check.
2. **Variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL` (optional), and `ALLOWED_ORIGINS` (e.g. `https://linkr.netlify.app,https://*--linkr.netlify.app`; add your Netlify URL once you have it). Railway sets `PORT`.
3. **Settings → Networking → Generate Domain**. That URL is your `NEXT_PUBLIC_API_URL`. Check `https://<domain>/health` returns `{"ok":true}`.

### Web app → Netlify
1. Netlify → **Add new site** → **Import an existing project** → pick this repo. `netlify.toml` sets the build; Next.js is detected automatically.
2. **Site configuration → Environment variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_API_URL` (the Railway URL), `NEXT_PUBLIC_SITE_URL` (your Netlify URL), `NEXT_PUBLIC_DEMO_MODE`, `DEMO_USER_PASSWORD`. Netlify does **not** need `GEMINI_API_KEY`.
3. Deploy, then make sure the Netlify URL is in Railway's `ALLOWED_ORIGINS`. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy Netlify after changing them.
4. Run `npm run seed` locally once against the same Supabase project.

### Live URLs
- Web app: https://linkr-demo.netlify.app
- AI service: https://linkr-production-07d0fcdd.up.railway.app (`/health`)

### How changes reach production
The Netlify site is on the free plan, which builds a private repo only for commits by its one linked Git account (the Enactus GitHub account). So:

1. Work on a branch with your own GitHub account and open a pull request into `main`. Don't push to `main` directly.
2. The Enactus account merges it with **Create a merge commit**. Not *Squash and merge* or *Rebase and merge*: those keep the PR author as the commit author, and Netlify will refuse to build.
3. The merge triggers the Netlify production deploy and the Railway redeploy.

Netlify deploy previews on pull requests will show as failed for the same reason; that's expected. Making the repo public or upgrading Netlify to Pro removes this restriction.

## 2–3 minute demo script
1. **Landing** – show the problem and tagline (15 s).
2. **Login as GlowSkin** (demo button) → **Create opportunity** → click the *Campus Social Media Campaign* / ambassador quick-fill → Publish.
3. Open the opportunity → **AI Matches**: Gemini ranks Emmanuel, Sarah, Daniel with explanations (30 s).
4. Switch to **Emmanuel** (sidebar demo switcher) → **Recommended for you** shows the new opportunity with match score → **Apply**.
5. Switch to **GlowSkin** → **Applicants** → **Accept** (referral code `LINKR-EMMANUEL` is generated).
6. Switch to **Emmanuel** → **My Work** shows the accepted opportunity and code.
7. Back as **GlowSkin** → **Record sale** a few times.
8. **Emmanuel → Earnings** shows commission totals. Close with the impact slide.

## Testing
```bash
npm run typecheck
npm run test:matching   # 23 tests, mocks Supabase + Gemini HTTP, no credentials needed
npm run test:api        # AI service: CORS, auth and routing, no credentials needed
npm run build
```
The database layer (schema, RLS, triggers, `record_sale`, `complete_service`) was verified with 54 assertions against an in-process Postgres (pglite).

## What is implemented / not
Implemented: auth with two roles, both dashboards, opportunities (sales & service), applications, Gemini matching both ways with caching and graceful fallback, referral codes, sales and earnings tracking, analytics, profiles, seed data, RLS.
Not implemented: real payments/payouts, email notifications, messaging, file uploads, admin panel.
**Not tested against a live Supabase project or the real Gemini API** (no credentials were available while building); everything else was.

## Commit vs. don't commit
Commit: everything except below. Never commit: `.env`, `.env.local`, `node_modules/`, `.next/`. Keep `.env.example`.

## Future improvements
Real payments (Paystack/Flutterwave), sale verification via referral-code checkout, multi-campus support, notifications, student portfolios and reviews.
