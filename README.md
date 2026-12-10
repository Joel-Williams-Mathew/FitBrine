# FITBRINE — AWAKEN. TRAIN. ASCEND.

A Solo Leveling-inspired **Hunter System** fitness tracker. Log real pushups, pullups and gym
days, and the System turns them into a permanent 24-stage rank, a streak record, analytics and a
32-record achievement archive.

Built with **React 19 + TypeScript + Vite**, **Tailwind CSS**, **Framer Motion**, **Recharts**,
**Zod**, and **Supabase / PostgreSQL** for production persistence and auth. Ships with a fully
playable **Local Hunter Mode** so it runs with zero configuration.

> **The System is trust-based.** FITBRINE records what you report. It has no sensors, no camera
> verification and no anti-cheat. The honesty is the point.

---

## Contents

- [Feature overview](#feature-overview)
- [Quick start](#quick-start)
- [Local Hunter Mode](#local-hunter-mode)
- [Supabase setup](#supabase-setup)
- [The rank engine](#the-rank-engine)
- [Achievements](#achievements)
- [XP and account level](#xp-and-account-level)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security and data model](#security-and-data-model)
- [Troubleshooting](#troubleshooting)

---

## Feature overview

### The System

- **24-stage rank ladder** — E, D, C, B, A and S divisions, four subranks each.
- **Triple-gated promotions** — a stage is only reached when **pushups, pullups and unique gym
  days all satisfy the threshold at the same time**. Over-performing one metric never skips a
  stage.
- **Sealed `???` classification** — beyond Apex Monarch lies THE UNMEASURABLE:
  `ERROR 000: Hunter capabilities exceed system measurement parameters.`
- **Permanent rank history** — promotions and assessment corrections are both recorded.
  Deletions can lower a rank, but the historical record is never erased.
- **Cinematic promotion overlay** — full-screen System announcement when a stage is crossed.

### Training and analytics

- Workout log with pushups, pullups and gym activity, CRUD, duplicate protection, notes and
  date validation.
- Dashboard with lifetime totals, current streak, next-stage requirements, recent activity and
  a live System feed.
- Statistics: 7 / 30 / 90 / 365-day range tabs, daily volume area chart, 26-week heatmap,
  six-month breakdown, discipline metrics, personal records and lifetime distribution.
- System Assistant: live AI chat for any training question, grounded in your own stats, with a
  keyless free model by default, optional bring-your-own-key providers and an offline local engine.
- Achievements: 31 visible records + 1 sealed record, seven rarities, filters, progress rings
  and detail dossiers.
- Hunter profile with avatar upload, identity fields and full service record.
- Settings: notification preferences, password change, JSON export/import and sign-out.

### Accounts

- Email/password registration and login.
- Forgot-password and reset-password flows.
- Local mode uses PBKDF2-hashed passwords and 30-minute single-use recovery tokens.
- Supabase mode uses Supabase Auth, including PKCE recovery links.
- Landing-page Hunter census showing the total registered account count. Supabase mode uses an
  aggregate-only `get_public_stats()` RPC; local mode counts accounts in the current browser.

### Interface

- Dark cinematic HUD design with cyan, violet and gold accents.
- Orbitron display type and Inter body type.
- Responsive layouts for desktop, tablet and mobile, including a mobile bottom nav.
- Loading, empty and error states throughout.
- Accessible focus rings, reduced-motion-safe animations and labelled controls.

---

## Quick start

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. With no environment variables present, the app starts in
**Local Hunter Mode**.

Production build:

```bash
npm run build
npm run preview
```

---

## Local Hunter Mode

If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are both absent, FITBRINE automatically uses
a browser-persisted repository. Everything works: accounts, workouts, rank, achievements,
statistics, profile, settings, password reset and data export.

Data lives in `localStorage` under `fitbrine.local.db.v1`. The UI clearly labels this mode and
warns that clearing browser storage erases the record.

**Local mode is for development, demos and personal single-device use.** It is not a secure
multi-user backend. Passwords are hashed with PBKDF2 via the Web Crypto API, but the whole
database is readable by anyone with access to that browser profile.

Use **Settings → Export Hunter record** to download a JSON backup. To move a local record into a
Supabase account, sign in to the Supabase deployment and use **Settings → Import Hunter archive**.
Only portable data (profile, settings, workouts) is imported; rank, XP and achievements are always
recomputed by the engine, duplicates are skipped, and the file is capped at 5,000 workouts.

---

## Supabase setup

### 1. Create the project

Create a project at <https://supabase.com>. Wait for the database to finish provisioning.

### 2. Apply the schema

Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run
it. The file is idempotent and can be re-run safely.

It creates:

| Object | Purpose |
| --- | --- |
| `profiles` | Hunter identity, username, avatar, bio and body metrics |
| `workouts` | Source-of-truth training log |
| `rank_stages` | Seeded 24-stage ladder |
| `achievements` | Seeded 32-record catalogue with conditions |
| `fitness_statistics` | Authoritative lifetime totals and rank index |
| `hunter_rank_state` | Last evaluated stage per Hunter |
| `rank_history` | Permanent promotion/demotion record |
| `user_achievements` | Unlock ledger, unique per Hunter |
| `xp_records` | Append-only cosmetic XP ledger |
| `user_settings` | Notification preferences |
| `recalculate_hunter()` | Server-side rank/stats/achievement engine |
| `get_public_stats()` | Aggregate-only registered Hunter count for the landing page |
| `avatars` bucket | Public avatar storage with per-user write policies |

It also installs:

- RLS on every table.
- A trigger creating profile, settings, rank state and stats when a user signs up.
- A safety-net trigger recalculating after workout changes.
- Read-only grants on all derived tables for clients.

### 3. Configure authentication

In **Authentication → Providers**, keep Email enabled.

For development, either:

- disable **Confirm email** (fastest), or
- keep it enabled and add `http://localhost:5173/**` to **Authentication → URL Configuration →
  Redirect URLs**.

The app redirects confirmed signups to `/login?confirmed=1` and recovery links to
`/reset-password`.

### 4. Environment variables

Copy `.env.example` to `.env` and fill in **Project Settings → API** values:

```bash
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
```

Restart `npm run dev`. The Settings page should now show **Supabase / PostgreSQL** as the
persistence engine.

Never put the **service-role key** in a `VITE_` variable. Only the anon/public key belongs in the
browser.

### 5. Deploy redirect URLs

Add your production domain and recovery URL to Supabase **Redirect URLs**, for example:

```
https://your-app.vercel.app/**
https://your-app.vercel.app/reset-password
```

---

## System Assistant

The **System Assistant** lives at `/coach` (sidebar → *System Assistant*, or the floating button
on mobile). It answers questions about the user's own training record and open training questions.

It has three layers:

1. **Free hosted model (default, no key)** — the app automatically uses a keyless hosted model
   ([Pollinations](https://pollinations.ai)) for every question, so open-ended prompts work out of
   the box. It retries once when the service is busy. Only **aggregate numbers** are sent: weekly
   summaries, totals, rank metrics, load, target odds and anomaly summaries. Notes, record ids and
   personal identifiers never leave the browser.
2. **Your own key (optional)** — connect OpenRouter, OpenAI, Gemini, Groq, Ollama or any
   OpenAI-compatible endpoint for higher quality, lower latency and better reliability. A saved
   connection takes precedence over the free model, and its failures are shown instead of hidden.
3. **Local engine (fallback)** — deterministic, offline, no network. Answers weekly analyses, rank
   outlook, load/recovery guidance, target odds, streak questions and anomalies directly from the
   same models as the Statistics page. It also ships a workout-programming library (push, pull,
   legs, arms, upper, full body, core, conditioning and general splits), so *"what should I include
   in push day?"* still works when the network does not.

If the free model is unavailable and no key is saved, the assistant falls back to the local engine
and says so; it never pretends a canned reply came from a model. **Disconnect** turns AI off
completely (including the free model) until you save a connection again. Setting
`VITE_COACH_MODE=local` forces the local engine for every deployment.

### Connection options

Click **Connect AI** (the brain icon in the assistant header, or the Brain card) and choose:

| Provider | Default model | Key |
| --- | --- | --- |
| Free model (default) | `openai` | not required |
| OpenRouter | `openai/gpt-4o-mini` | required |
| OpenAI | `gpt-4o-mini` | required |
| Google Gemini | `gemini-2.0-flash` | required |
| Groq | `llama-3.3-70b-versatile` | required |
| Ollama | `llama3.1` | not required (local) |
| Custom | any | depends on endpoint |

The base URL and model are editable, and **Test** verifies the connection before saving. A saved
config is stored in this browser's local storage (`fitbrine.coach.ai.v1`) and requests go directly
from the browser to the provider. This is convenient, but a production deployment should prefer the
Edge Function below so the key never lives in the client.

### Enable the server-side AI layer

```bash
supabase functions deploy coach
supabase secrets set COACH_API_KEY=your-provider-key
# optional:
supabase secrets set COACH_MODEL=gpt-4o-mini
supabase secrets set COACH_API_URL=https://api.openai.com/v1/chat/completions
supabase secrets set COACH_ALLOWED_ORIGIN=https://your-app.vercel.app
```

`COACH_API_URL` accepts any OpenAI-compatible chat-completions endpoint. The function rate-limits
requests, caps message/context size and never exposes the key to the browser. An in-app connection
takes precedence over the Edge Function when both are available.

To force local-only behaviour in the client, set `VITE_COACH_MODE=local`.

---

## The rank engine

The canonical ladder lives in [`src/domain/ranks.ts`](src/domain/ranks.ts). The SQL seed in
`supabase/schema.sql` mirrors it exactly.

| Stage | Main rank | Subrank | Pushups | Pullups | Gym days |
| ---: | :---: | --- | ---: | ---: | ---: |
| 0 | E | Recruit | 0 | 0 | 0 |
| 1 | E | Trainee | 50 | 5 | 3 |
| 2 | E | Apprentice | 150 | 10 | 7 |
| 3 | E | Soldier | 300 | 20 | 14 |
| 4 | D | Fighter | 500 | 30 | 21 |
| 5 | D | Warrior | 800 | 45 | 30 |
| 6 | D | Veteran | 1,200 | 60 | 45 |
| 7 | D | Elite | 1,800 | 80 | 60 |
| 8 | C | Specialist | 2,500 | 100 | 80 |
| 9 | C | Champion | 3,500 | 130 | 100 |
| 10 | C | Knight | 5,000 | 170 | 125 |
| 11 | C | Captain | 7,000 | 220 | 150 |
| 12 | B | Guardian | 9,500 | 280 | 180 |
| 13 | B | Paladin | 12,500 | 350 | 220 |
| 14 | B | Commander | 16,000 | 450 | 260 |
| 15 | B | General | 20,000 | 550 | 300 |
| 16 | A | Marshal | 25,000 | 700 | 350 |
| 17 | A | Overlord | 30,000 | 850 | 400 |
| 18 | A | Conqueror | 36,000 | 1,000 | 450 |
| 19 | A | Sovereign | 43,000 | 1,200 | 500 |
| 20 | S | Grandmaster | 50,000 | 1,500 | 600 |
| 21 | S | Emperor | 60,000 | 1,800 | 700 |
| 22 | S | Monarch | 72,000 | 2,200 | 800 |
| 23 | S | Apex Monarch | 85,000 | 2,600 | 900 |

The current stage is the **highest stage whose three thresholds are all met**. Rank is computed
from lifetime totals — it is independent of XP, streaks, achievements and account age.

Client-side evaluation lives in [`src/domain/rankEngine.ts`](src/domain/rankEngine.ts). In
Supabase mode, the same rule is enforced by `recalculate_hunter()` and stored in
`fitness_statistics.rank_stage_index`.

---

## Achievements

[`src/domain/achievements.ts`](src/domain/achievements.ts) defines 31 visible records and one
sealed record across six categories:

- **Awakening** — first workouts and long-term volume.
- **Strength** — pushup and pullup milestones.
- **Consistency** — streaks and best calendar month.
- **Gym** — unique gym-day milestones.
- **Rank** — official assessment milestones.
- **Special** — triple-threat days, perfect weeks, total workout volume and the sealed record.

Rarities: Common, Uncommon, Rare, Epic, Legendary, Mythic and Secret.

Rules:

- An achievement unlocks **once** and is never removed, even if a workout is later edited or
  deleted.
- Secret achievements hide their condition until unlocked.
- Achievements **never affect rank**.
- Conditions are evaluated against lifetime metrics and the current rank index.

`recalculate_hunter()` performs the same evaluation server-side and inserts into
`user_achievements` with `ON CONFLICT DO NOTHING`, so duplicate unlocks are impossible.

---

## XP and account level

XP is **cosmetic, optional and append-only**. It is deliberately separate from Hunter Rank.

| Source | XP |
| --- | ---: |
| Pushup workout | 10 |
| Pullup workout | 12 |
| Gym workout | 30 |
| Rank promotion | 120 |
| Common achievement | 50 |
| Uncommon achievement | 75 |
| Rare achievement | 100 |
| Epic achievement | 150 |
| Legendary achievement | 250 |
| Mythic achievement | 400 |
| Secret achievement | 500 |

Tune these in [`src/domain/xp.ts`](src/domain/xp.ts) and in the `achievements.xp_reward` seeds if
you change them. `workouts.xp_awarded` guarantees each workout awards XP exactly once, even when
recalculation runs repeatedly.

---

## Project structure

```
fitbrine/
├─ public/
│  └─ favicon.svg
├─ src/
│  ├─ components/
│  │  ├─ achievements/   Achievement cards and dossier modal
│  │  ├─ brand/          Logo, rune circle, rank crest, ambient background
│  │  ├─ charts/         Recharts progression chart
│  │  ├─ hunter/         Rank cards, metrics, feed, promotion overlay
│  │  ├─ layout/         App shell, sidebar, topbar, mobile nav, auth layout
│  │  ├─ ui/             Buttons, fields, modal, progress, empty states
│  │  └─ workout/        Workout form modal
│  ├─ context/
│  │  ├─ HunterContext.tsx   Auth, mutations, notifications, promotion state
│  │  └─ ToastContext.tsx    System toasts
│  ├─ data/
│  │  ├─ index.ts            Repository selector
│  │  ├─ localRepository.ts  Local Hunter Mode
│  │  ├─ supabaseRepository.ts
│  │  └─ repository.ts       Shared contract and errors
│  ├─ domain/
│  │  ├─ achievements.ts     Catalogue and rarities
│  │  ├─ achievementEngine.ts Evaluation and progress
│  │  ├─ rankEngine.ts       Authoritative rank calculation
│  │  ├─ ranks.ts            The 24-stage ladder + UNMEASURABLE
│  │  ├─ stats.ts            Totals, streaks, series, heatmap
│  │  ├─ validation.ts       Zod schemas and duplicate guard
│  │  └─ xp.ts               Cosmetic account progression
│  ├─ hooks/
│  ├─ lib/                   Dates, utils, Supabase client, image resize
│  ├─ pages/                 Dashboard, workouts, rank, stats, achievements,
│  │                         profile, settings, auth, landing, 404
│  ├─ App.tsx                Routes
│  ├─ index.css              Design system
│  └─ main.tsx               Providers and entry point
├─ supabase/
│  └─ schema.sql             Full database schema, RLS and engine
├─ tailwind.config.ts
├─ vercel.json
└─ package.json
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite on port 5173 |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run test` | Run the domain test suite once |
| `npm run test:watch` | Run tests in watch mode |

---

## Testing

The domain layer is framework-independent and covered by Vitest:

```bash
npm run typecheck
npm run test
npm run build
```

Coverage includes rank thresholds, triple gating, promotion/demotion boundaries, the `???`
ceiling, stats aggregation, streaks, monthly maximums, triple-threat detection, achievement
evaluation, secret masking, duplicate prevention, XP totals and level progression.

Supabase mode requires a live project to test end-to-end. The SQL engine mirrors the tested
client logic, but always verify with a staging project after changing either side.

---

## Deployment

### Vercel

1. Push the repository to GitHub.
2. Import it in Vercel.
3. Framework preset: **Vite**.
4. Build command: `npm run build`; output directory: `dist`.
5. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables**.
6. Deploy. `vercel.json` rewrites all non-asset routes to `index.html` for client-side routing.
7. Add the deployment URL to Supabase Auth redirect URLs.

Any static host works, provided SPA fallback routing is configured.

---

## Security and data model

- **RLS everywhere.** Every user-owned table is restricted to `auth.uid() = user_id`.
- **Authoritative derived data.** Clients can read `fitness_statistics`, `rank_history`,
  `user_achievements` and `xp_records`, but cannot write them. Only the `SECURITY DEFINER`
  engine writes those tables.
- **Server-side rank.** Editing a workout cannot forge a rank; the database recalculates from the
  workout table on every mutation.
- **Unique achievement ledger.** `unique (user_id, achievement_id)` prevents double unlocks.
- **Duplicate workout guard.** A unique index mirrors the client-side duplicate check.
- **Storage isolation.** Avatars are public to read, but each Hunter can only write inside
  `avatars/<their-user-id>/`.
- **Aggregate-only census.** The landing-page count comes from `get_public_stats()`, which returns
  a single total and never exposes identities, emails or individual profiles.
- **No client secrets.** Only the Supabase anon/public key is used in the browser.

If you expose a new mutation path, call `recalculate_hunter()` from it. Never update
`fitness_statistics` or `user_achievements` directly from client code.

---

## Troubleshooting

**The app says “Local Hunter Mode”.**
Both Supabase variables are missing or empty. Add them to `.env` and restart the dev server.

**“Could not upload your avatar. Make sure the public 'avatars' storage bucket exists.”**
Re-run the storage section of `schema.sql`. It creates the bucket and folder policies.

**Recovery email never arrives.**
Check Supabase Auth logs and spam. In local mode, the recovery link is shown directly on the
forgot-password screen instead of being emailed.

**Signup succeeds but no profile appears.**
Re-run `schema.sql` so `handle_new_user()` and its trigger exist. Confirm the Email provider is
enabled.

**Rank does not match expectations.**
Rank requires all three metrics at once. Check lifetime pushups, lifetime pullups and unique gym
days in Statistics. Deleting a workout legitimately lowers lifetime totals and can lower rank.

**The landing page says “Census unavailable”.**
Re-run `schema.sql` so `get_public_stats()` exists and has `execute` granted to `anon`. In local
mode the badge instead reports accounts saved in the current browser.

**SQL re-run errors.**
The schema is idempotent, but policies and triggers are dropped and recreated. If you have
customised an object, review it before re-running.

---

## Trust disclaimer

FITBRINE is a manual, self-reported training tracker. It is not a medical device, coaching
service or verified competition platform. The System cannot detect exaggeration, and rank is
meaningful only to the extent that your entries are honest. Train safely and within your limits.
