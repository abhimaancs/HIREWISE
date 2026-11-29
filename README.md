# HireWise — AI-Powered Job Matching Platform

> An AI-assisted hiring platform that helps candidates discover relevant roles and helps companies review applicants with explainable, job-related scores.

**Live Demo → [hirewise-henna.vercel.app](https://hirewise-henna.vercel.app)**

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Database Schema](#database-schema)
- [Database Migrations](docs/database-migrations.md)
- [Demo Flow](#demo-flow)
- [Local Setup](#local-setup)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)

---

## Overview

HireWise is a two-sided hiring platform built for the Indian internship and early-career market. Candidates build a structured profile, upload their resume, and get AI-generated match scores against every active job. Companies post roles and receive a ranked list of candidates scored by the same AI.

The app uses Mistral through OpenRouter for job matching, applicant ranking, and cover-letter drafts. Match scores are advisory. Job and applicant matching falls back to deterministic skill overlap when the model is unavailable or returns unusable output.

---

## Features

### For Candidates
- **Profile builder** — name, skills (tag input), experience, college, bio, location
- **PDF resume upload** — stored in a private Supabase Storage bucket; access uses short-lived signed URLs
- **AI match scores** — every job card shows a 0–100% match with a one-line reason
- **Job detail page** — full description, required skills with matched skills highlighted green, sticky apply sidebar
- **One-click apply / withdraw** — with inline confirmation before withdrawal
- **Application tracker** — status board showing Applied / Shortlisted / Rejected with date
- **AI cover letter** — one-click generation tailored to a specific job
- **Direct messaging** — real-time chat with hiring managers, no recruiters

### For Companies
- **Job posting** — title, description, location, type, salary range, required skills
- **Pause / activate** — toggle job visibility without deleting
- **AI candidate ranking** — ranked list of applicants scored against the job
- **Status management** — move applications from Applied → Shortlisted / Rejected
- **Direct messaging** — message shortlisted candidates

### Platform
- Email + password auth (Supabase Auth)
- Role-based routing — candidates and companies see different nav and dashboards
- Row-level security on every table — users can only read and write their own data
- Responsive layout — single-column below 768px
- Active nav highlighting — current route highlighted with indigo underline

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Browser (Next.js 16 + React 19)              │
│                                                                  │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  Public  │  │  Candidate   │  │        Company           │  │
│  │  /       │  │  /jobs       │  │  /company/jobs           │  │
│  │  /browse │  │  /jobs/[id]  │  │  /company/candidates     │  │
│  │  /about  │  │  /profile    │  │  /company/profile        │  │
│  └──────────┘  │  /applications│  └──────────────────────────┘  │
│                │  /conversations│                                │
│                └──────────────┘                                  │
└─────────────────────────┬───────────────────────────────────────┘
                          │ fetch / supabase-js
          ┌───────────────┼────────────────┐
          │               │                │
          ▼               ▼                ▼
  ┌───────────────┐  ┌──────────┐  ┌─────────────────┐
  │  Next.js API  │  │ Supabase │  │  Supabase       │
  │  Route Handlers│  │  Auth    │  │  Storage        │
  │               │  │  (email) │  │  (resumes/)     │
  │  /api/match-  │  └──────────┘  └─────────────────┘
  │    jobs       │
  │  /api/match-  │  ┌─────────────────────────────────┐
  │    candidates │  │       Supabase Postgres          │
  │  /api/cover-  │  │                                  │
  │    letter     │  │  profiles · candidate_profiles   │
  └───────┬───────┘  │  jobs · applications             │
          │          │  conversations · messages         │
          ▼          └─────────────────────────────────┘
  ┌───────────────┐
  │  OpenRouter   │
  │  API          │
  │  (Mistral-7B  │
  │   Instruct)   │
  └───────────────┘
```

**AI data handling:**
- Job matching sends the candidate’s skills and experience, plus active job fields, to OpenRouter. Candidate identity and school are excluded.
- Applicant ranking sends job requirements and candidate skills and experience with temporary references. Names, schools, and candidate IDs are excluded from the model prompt.
- Cover-letter generation sends the candidate’s name, skills, experience, college, and bio plus job details to OpenRouter. The result is a draft for the candidate to review.
- Resume autofill is optional. Only after the candidate enables it, extracted resume text is sent to Google AI; the uploaded PDF remains in private storage.
- AI scores and text are suggestions. Hiring decisions and profile edits remain with people.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router) |
| UI library | React 19.3.1 |
| Language | TypeScript 5 |
| Styling | Inline CSS (custom dark design system) |
| Auth | Supabase Auth (email + password) |
| Database | Supabase Postgres (with RLS) |
| File Storage | Supabase Storage |
| AI / LLM | Mistral-7B Instruct via OpenRouter API |
| Icons | Lucide React |
| Fonts | Syne + DM Sans (Google Fonts) |
| Deployment | Vercel |

---

## Database Schema

The live databases use Row Level Security. The SQL file at the repository root is a deprecated historical snapshot and must not be executed. The checked-in SQL files are incremental changes, and the production and E2E migration histories currently differ; see [database migration status](docs/database-migrations.md) before applying SQL.

### `profiles`
Stores application identity and role data; `id` references the matching Supabase Auth user.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key — matches `auth.users.id` |
| `email` | `text` | User's email |
| `name` | `text` | Display name |
| `role` | `text` | `'candidate'` or `'company'` |
| `created_at` | `timestamptz` | Auto |

### `candidate_profiles`
Extended profile for candidates. Drives AI matching.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | FK → `profiles.id` |
| `skills` | `text[]` | Array of skill strings |
| `experience_years` | `int` | Years of experience |
| `college` | `text` | University name |
| `bio` | `text` | Short bio |
| `location` | `text` | City / remote |
| `resume_url` | `text` | Private Storage object path; the app creates short-lived signed URLs for authorized viewing |

### `jobs`
Job postings created by companies.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `company_id` | `uuid` | FK → `profiles.id` |
| `title` | `text` | Job title |
| `description` | `text` | Full description |
| `required_skills` | `text[]` | Used by matching engine |
| `job_type` | `text` | `full-time / internship / remote / part-time` |
| `location` | `text` | |
| `salary_range` | `text` | Display string e.g. `₹12–18 LPA` |
| `is_active` | `bool` | Controls visibility to candidates |
| `created_at` | `timestamptz` | Auto |

### `applications`
Tracks every candidate–job application with status lifecycle.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `candidate_id` | `uuid` | FK → `profiles.id` |
| `job_id` | `uuid` | FK → `jobs.id` |
| `status` | `text` | `applied → shortlisted / rejected` |
| `applied_at` | `timestamptz` | Auto |

Unique constraint on `(candidate_id, job_id)` — one application per job. Candidates can withdraw while `status = 'applied'`; shortlisted/rejected applications are locked.

### `conversations` + `messages`
Real-time direct messaging between candidates and companies.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `candidate_id` | `uuid` | FK → `profiles.id` |
| `company_id` | `uuid` | FK → `profiles.id` |
| `job_id` | `uuid` | FK → `jobs.id` |
| `created_at` | `timestamptz` | Auto |

---

## Demo Flow

### As a Candidate
1. Sign up at `/signup` — select **Candidate**
2. Complete your profile at `/profile` — add skills (e.g. React, Node.js, TypeScript), experience, college
3. Optionally upload a PDF resume
4. Go to `/jobs` — AI scores and ranks all active jobs against your profile
5. Click any job card to open the detail page — see your match %, matched skills highlighted
6. Hit **Apply →** — application recorded with status `applied`
7. Check `/applications` to track status changes

### As a Company
1. Sign up at `/signup?role=company` — select **Company**
2. Complete company profile at `/company/profile`
3. Post a job at `/company/jobs` — add title, description, required skills
4. Go to `/company/candidates` — AI ranks all applicants by fit score
5. Shortlist or reject candidates — status updates reflect instantly on the candidate's side
6. Message shortlisted candidates directly via `/conversations`

---

## Local Setup

### Prerequisites

- Node.js 20.9 or newer
- Docker Desktop
- [Supabase CLI](https://supabase.com/docs/guides/cli/getting-started)
- An [OpenRouter](https://openrouter.ai) API key for AI matching, applicant ranking, and cover letters
- A Google AI API key for optional resume autofill

### 1. Clone and install

```powershell
git clone https://github.com/abhimaancs/hirewise.git
cd hirewise
npm ci
```

### 2. Start the local database

With Docker Desktop running, open a terminal in the repository:

```powershell
supabase start
supabase status
```

On first start, Supabase applies the checked-in migrations and creates the private resume bucket. To rebuild the disposable local database later, run `supabase db reset`; this resets only the local database.

### 3. Configure the app

Create your local environment file:

```powershell
Copy-Item .env.local.example .env.local
```

For local development, set `NEXT_PUBLIC_SUPABASE_URL` to the `API_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the `PUBLISHABLE_KEY` shown by `supabase status`. Add AI provider keys only if you want to use those features. Do not put a Supabase secret/service-role key in `.env.local`.

See [Environment Variables](#environment-variables) and the [database migration guide](docs/database-migrations.md) for details.

### 4. Run the app

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

| Variable | Required for | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | App | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App | Supabase anon/publishable key; safe for browser use with RLS enabled |
| `OPENROUTER_API_KEY` | AI features | OpenRouter key for matching, applicant ranking, and cover-letter generation. Job matching has a deterministic fallback; other AI actions need the provider. |
| `GOOGLE_AI_KEY` | Resume autofill | Google AI API key; resume text is sent only after the user opts into autofill. |
| `GEMINI_MODEL` | Optional | Resume parsing model override; defaults to `gemini-3.8-flash`. |

The app does not need a Supabase service-role key in local or browser configuration. Never expose a service-role/secret key through a `NEXT_PUBLIC_*` variable.

Get Supabase keys from Dashboard → Settings → API. Get an OpenRouter key at [openrouter.ai/keys](https://openrouter.ai/keys). Get a Google AI API key in [Google AI Studio](https://aistudio.google.com/apikey).

### Optional authenticated RLS integration tests

`npm test` includes an authenticated Supabase integration test. It skips when the isolated test-project credentials are not configured. To enable it in GitHub Actions, add these repository secrets under **Settings → Secrets and variables → Actions**:

| Secret | Value |
|---|---|
| `HIREWISE_RLS_TEST_SUPABASE_URL` | URL of the dedicated Hirewise test project |
| `HIREWISE_RLS_TEST_PUBLISHABLE_KEY` | Publishable key for that test project |
| `HIREWISE_RLS_TEST_SECRET_KEY` | Secret key for that test project only |

The test refuses to run against any project except the isolated Hirewise test project. It creates three temporary accounts and synthetic profiles, an application, and PDF resumes; it checks candidate, company, and unrelated-user access through the authenticated API, then removes the files through Storage and deletes the test accounts. Never configure production credentials for these tests.

---

## Project Structure

```
hirewise/
├── app/
│   ├── page.tsx                  # Landing page
│   ├── layout.tsx                # Root layout (fonts, metadata)
│   ├── globals.css               # Dark theme base styles
│   ├── login/                    # Auth pages
│   ├── signup/
│   ├── onboarding/               # Post-signup setup flow
│   ├── profile/                  # Candidate profile builder
│   ├── jobs/
│   │   ├── page.tsx              # AI-ranked job feed
│   │   └── [id]/page.tsx         # Job detail + apply
│   ├── applications/             # Candidate application tracker
│   ├── conversations/            # Message inbox
│   ├── chat/[id]/                # Individual conversation
│   ├── browse-jobs/              # Public job board (no auth)
│   ├── company/
│   │   ├── jobs/                 # Post and manage jobs
│   │   ├── candidates/           # AI-ranked applicant list
│   │   └── profile/              # Company profile
│   └── api/
│       ├── match-jobs/           # LLM scoring: candidate ↔ jobs
│       ├── match-candidates/     # LLM scoring: job ↔ candidates
│       ├── cover-letter/         # LLM cover letter generation
│       └── parse-resume/         # Optional, consent-based Google AI parsing
├── components/
│   └── layout/
│       └── Navbar.tsx            # Responsive nav with active route highlighting
├── lib/
│   └── supabase.ts               # Supabase browser client
├── supabase/                    # Local Supabase config and canonical migrations
├── migrations/                  # Legacy-path note; see migrations/README.md
├── docs/
│   └── database-migrations.md    # Local migrations and hosted ledger status
├── supabase-schema.sql           # Deprecated warning only; do not execute
├── tests/                        # Unit and authenticated integration tests
└── types/                        # Shared TypeScript interfaces
```

---

## License

MIT
