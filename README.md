# ✈ ClaimAir

> **Your flight. Your rights. Your money.**

ClaimAir helps passengers check their compensation rights after flight delays, cancellations, baggage damage, or denied boarding — and generates a legal claim letter in seconds using AI.

---

## Features

- **Live flight lookup** — AviationStack API with 6-hour caching
- **Rights calculator** — DGCA, EU261/2004, Montreal Convention, US DOT
- **AI claim letters** — Groq (GPT-OSS 120B) generates formal legal letters
- **6 claim types** — Delay, Cancellation, Baggage damage, Baggage lost, Denied boarding, Missed connection
- **Multi-step claim wizard** — Expense tracking, photo uploads, evidence review
- **Claims dashboard** — Real-time status tracking via Supabase
- **Escalation letters** — Stronger follow-up if airline doesn't respond in 14 days
- **Email notifications** — Resend API for status updates
- **Auth** — Supabase Auth (email + Google OAuth)
- **Storage** — Supabase Storage for baggage photos and receipts

---

## Tech Stack

| Layer       | Technology                        |
|-------------|-----------------------------------|
| Frontend    | React 18 + Vite + React Router v6 |
| Animation   | Framer Motion                     |
| Database    | Supabase (PostgreSQL)             |
| Auth        | Supabase Auth                     |
| Storage     | Supabase Storage                  |
| Backend     | Vercel Serverless Functions       |
| AI          | Groq API (openai/gpt-oss-120b)   |
| Flight data | AviationStack API                 |
| Email       | Resend                            |
| Hosting     | Vercel                            |

---

## Local Setup

### 1. Clone and install

```bash
git clone https://github.com/yourusername/claimair.git
cd claimair
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project (free)
2. Go to **SQL Editor** → paste the contents of `supabase/schema.sql` → Run
3. Go to **Storage** → Create 3 buckets: `baggage-photos`, `receipts`, `letters` (all private)
4. Go to **Authentication → Providers** → Enable Google OAuth (optional)
5. Copy your Project URL and anon key from **Settings → API**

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

Open [http://localhost:3000](http://localhost:3000)

> **Note:** Without API keys you can use the sample flights, enter flight details by hand, and get template letters (no AI). Add keys to unlock full functionality.

---

## Deployment to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/claimair.git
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
| `RESEND_API_KEY` | Resend API key |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (from Settings → API) |

### 4. Deploy

Click **Deploy** — live in ~2 minutes.

---

## Getting Free API Keys

### AviationStack (flight data)
1. Go to [aviationstack.com](https://aviationstack.com)
2. Click **Get Free API Key**
3. 500 requests/month free — no credit card

### Groq (AI letter generation)
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up → **API Keys** → Create key
3. Free tier available — very fast inference

### Resend (email notifications)
1. Go to [resend.com](https://resend.com)
2. Sign up → **API Keys** → Create key
3. 3,000 emails/month free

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
| AviationStack | 500 req/month | Cached 6h so ~83 unique flights |
| Groq API | Free tier | Fast GPT-OSS inference |
| Resend | 3,000 emails/month | Claim confirmations |
| Vercel | Unlimited deploys | Hobby plan |

---

## Custom Domain (claimair.com)

1. Buy domain at [namecheap.com](https://namecheap.com) (~$12/year)
2. In Vercel → **Project → Settings → Domains** → Add `claimair.com`
3. Vercel gives you DNS records to add at Namecheap
4. Propagates in ~10 minutes

---

## Project Structure

```
claimair/
├── src/
│   ├── pages/           # Landing, Login, FlightResult, ClaimForm, LetterGenerator, MyClaims, Profile
│   ├── components/      # Navbar, FlightCard, RightsCalculator, StepWizard, BaggageForm, LetterPreview, ClaimCard
│   ├── lib/             # supabase.js, rightsEngine.js, letterTemplates.js
│   ├── hooks/           # useAuth.js, useClaims.js, useScrollAnimation.js
│   ├── styles/          # global.css, animations.css
│   └── App.jsx          # Router + Auth context + Toast system
├── api/
│   ├── flight.js        # AviationStack proxy + cache
│   ├── letter.js        # Groq AI proxy
│   └── notify.js        # Resend email
└── supabase/
    └── schema.sql       # Full DB schema + RLS policies
```

---

## License

MIT — built to fight for passengers ✈
