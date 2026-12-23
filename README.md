# ✈ ClaimAir

**Live: [claimair-virid.vercel.app](https://claimair-virid.vercel.app)**

ClaimAir tells air passengers what an airline owes them after a delay, cancellation, denied boarding or baggage problem. It shows the rule behind the answer and writes a claim letter ready to send.

It gives general information, not legal advice.

## Features

- **Rights engine:** picks the rule from the route, airline and claim type, and explains the result with its conditions and source. It covers India's DGCA rules, EU261, UK261, US DOT and the Montreal Convention, and has unit tests.
- **Flight lookup:** AeroDataBox first, AviationStack as a backup, cached in Supabase. If a flight can't be found, visitors enter the details themselves.
- **Claim letters:** written by AI (Groq) from the saved facts only, with a template if the AI is unavailable.
- **Claim form:** costs, baggage details, photos, drafts and editing.
- **Claim pack:** joins the letter, costs, tickets, receipts and photos into one PDF, made in the browser.
- **Claim timeline:** shows the next step, offers a follow-up letter after 14 days, adds a calendar reminder and helps with a complaint to AirSewa or the right authority abroad.
- **Boarding pass scan:** reads the barcode on the device and fills in the flight, name and booking reference.
- **[Demo dashboard](https://claimair-virid.vercel.app/demo):** sample claims to try without an account.
- **Works without an account:** claims stay in the browser and can be added to an account after sign-in.
- **Accounts:** email or Google sign-in, password reset and full account deletion.

## How it works

```mermaid
flowchart LR
  UI[React app] -->|flight number and date| F[/api/flight/]
  F --> C[(Supabase cache)]
  F --> A[AeroDataBox]
  F -.backup.-> S[AviationStack]
  UI --> R[Rights engine]
  UI -->|claim facts| L[/api/letter/]
  L --> G[Groq AI]
  UI -->|claims, protected by row level security| D[(Supabase)]
```

The rights engine (`src/lib/rightsEngine.js`) is plain JavaScript with no dependencies. The browser uses it to show results and the letter API uses it to cite the same rule.

## Tech stack

React 18, Vite, React Router and Framer Motion · Supabase (PostgreSQL, auth, storage) · Vercel Functions · Groq · GitHub Actions

---

## Local Setup

### 1. Clone and install

```bash
git clone https://github.com/athulr0007/ClaimAir.git
cd claimair
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project (free)
2. Go to **SQL Editor** → paste the contents of `supabase/schema.sql` → Run
3. Go to **Storage** → Check that the `baggage-photos` and `receipts` buckets exist (all private; the SQL script also sets this up)
4. Go to **Authentication → Providers** → Enable Google OAuth (optional)
5. In **Authentication → URL Configuration**, set the site URL and add `/my-claims` and `/reset-password` to the redirect URLs
6. Copy your Project URL and anon key from **Settings → API**

### 3. Set environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
VITE_SUPABASE_URL=https://yourproject.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run the tests with `npm test`.

> **Note:** Without API keys you can use the sample flights, enter flight details by hand, and get template letters (no AI). Add keys to unlock full functionality.

---

## Deployment to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/athulr0007/ClaimAir.git
git push -u origin main
```

### 2. Connect to Vercel

1. Go to [vercel.com](https://vercel.com) → Import project from GitHub
2. Framework preset: **Vite**
3. Root directory: `/` (default)

### 3. Add environment variables in Vercel

Go to **Project → Settings → Environment Variables** and add:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `AERODATABOX_KEY` | AeroDataBox key from RapidAPI (free plan, supports past dates) |
| `AVIATIONSTACK_KEY` | AviationStack API key |
| `GROQ_API_KEY` | Groq API key |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (from Settings → API) |

### 4. Deploy

Click **Deploy** — live in ~2 minutes.

---

## Getting Free API Keys

### AeroDataBox (flight data)
1. Open [AeroDataBox on RapidAPI](https://rapidapi.com/aedbx-aedbx/api/aerodatabox) and subscribe to the free Basic plan
2. Copy the `X-RapidAPI-Key` value into `AERODATABOX_KEY`

AviationStack is optional and is used only when AeroDataBox has no answer.

### Groq (AI letter generation)
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up → **API Keys** → Create key
3. Free tier available — very fast inference

### Supabase (database + auth + storage)
1. Go to [supabase.com](https://supabase.com)
2. New project (free)
3. 500MB database, 1GB storage, 50,000 MAU — all free

---

## Free Tier Limits

| Service | Free limit | Notes |
|---|---|---|
| Supabase DB | 500MB + 2GB bandwidth | More than enough for portfolio |
| Supabase Storage | 1GB | Baggage photos + receipts |
| Supabase Auth | 50,000 MAU | Effectively unlimited |
| AeroDataBox | About 200 lookups a month | Finished flights are cached for 6 hours |
| Groq API | Free tier | Fast GPT-OSS inference |
| Vercel | Unlimited deploys | Hobby plan |

---

## Project structure

```
api/            Vercel functions: flight, letter, delete-account, health
src/lib/        rights engine, airports, letters, Supabase and browser storage
src/hooks/      sign-in state and claims
src/pages/      one file per screen
src/components/ shared parts
supabase/       database schema, access rules and storage buckets
tests/          unit tests
```

## License

MIT
