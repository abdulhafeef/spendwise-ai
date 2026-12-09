<div align="center">

# SpendWise AI

**Track every rupee. Understand your spending. Build better saving habits.**

A personal finance tracking web application built in INR (`₹`) to manage multi-wallet transactions, monitor budgets, plan savings goals, and generate AI-powered spending insights.

[Live Application](https://spendwise-ai-iota.vercel.app) · [GitHub Repository](https://github.com/abdulhafeef/spendwise-ai)

<br />

![Next.js](https://img.shields.io/badge/Next.js-16-111114?style=for-the-badge&logo=nextdotjs&logoColor=white&labelColor=18181B)
![React](https://img.shields.io/badge/React-19-111114?style=for-the-badge&logo=react&logoColor=10B981&labelColor=18181B)
![TypeScript](https://img.shields.io/badge/TypeScript-5-111114?style=for-the-badge&logo=typescript&logoColor=10B981&labelColor=18181B)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-111114?style=for-the-badge&logo=tailwindcss&logoColor=10B981&labelColor=18181B)
![Supabase](https://img.shields.io/badge/Supabase-DB_%26_Auth-111114?style=for-the-badge&logo=supabase&logoColor=10B981&labelColor=18181B)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-RLS-111114?style=for-the-badge&logo=postgresql&logoColor=white&labelColor=18181B)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-API-111114?style=for-the-badge&logo=googlegemini&logoColor=10B981&labelColor=18181B)
![Vercel](https://img.shields.io/badge/Vercel-Deployment-111114?style=for-the-badge&logo=vercel&logoColor=white&labelColor=18181B)

</div>

---

## Why I Built It

> *"It wasn't one big purchase that made me think about tracking my money. It was all the little ones."*

I often struggled to remember where my money went. Small everyday expenses like petrol, food, shopping, and travel would quietly add up, and money lent or borrowed between friends was easy to lose track of. By the end of the week or month, I couldn't clearly see how much I had spent, how much I had received, or how much money I actually had left.

I also wanted to build a steadier saving habit for personal targets, such as buying a new laptop, and needed a clear way to track progress over time.

That's how **SpendWise AI** started — as a practical workspace to bring daily expenses, wallet balances, IOUs, budgets, and savings goals into one place.

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/wise1.png" alt="SpendWise AI Dashboard Overview and AI Quick Add" width="100%" />
</p>
<p align="center">
  <strong>Dashboard Overview &amp; AI Quick Add</strong><br />
  <sub>AI Quick Add preview, account overview metrics, and multi-wallet balance cards.</sub>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <p align="center">
        <img src="docs/screenshots/wise2.png" alt="SpendWise AI Spending Insights and Financial Charts" width="100%" />
      </p>
      <p align="center">
        <strong>Spending Insights &amp; Charts</strong><br />
        <sub>Category breakdown donut chart, daily Money In vs. Money Out bars, payment mix, and goal finish-line predictor.</sub>
      </p>
    </td>
    <td width="50%" valign="top">
      <p align="center">
        <img src="docs/screenshots/wise3.png" alt="SpendWise AI Finance Coach and Cash Runway" width="100%" />
      </p>
      <p align="center">
        <strong>AI Finance Coach</strong><br />
        <sub>Live Gemini insights, Can I Spend This? checker, natural-language Q&amp;A, and cash runway estimates.</sub>
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p align="center">
        <img src="docs/screenshots/wise4.png" alt="SpendWise AI Savings Goals and Milestones" width="100%" />
      </p>
      <p align="center">
        <strong>Savings Goals &amp; Milestones</strong><br />
        <sub>Dedicated INR savings targets, 10%–100% milestone badges, and wallet-linked contribution history.</sub>
      </p>
    </td>
    <td width="50%" valign="top">
      <p align="center">
        <img src="docs/screenshots/wise5.png" alt="SpendWise AI Login and Authentication Page" width="100%" />
      </p>
      <p align="center">
        <strong>Login &amp; Authentication</strong><br />
        <sub>Responsive split-screen Sign In / Sign Up interface with password visibility toggle and theme switch.</sub>
      </p>
    </td>
  </tr>
</table>

---

## Key Features

- **Financial Dashboard Overview** — Summarizes Total Available Balance, Money Received (This Month), Recorded Expenses (This Month), and Saved in Goals alongside Recent Activity and active savings milestones.
- **Multi-Wallet Transaction Tracking** — Tracks expenses, income, and wallet-to-wallet transfers across `Cash`, `Bank`, `UPI`, and `Other` wallets with payment methods (`UPI`, `Cash`, `Debit Card`, `Credit Card`, `Bank Transfer`). Transfers update balances without inflating monthly income, expense, or budget totals.
- **AI Quick Add** — Parses natural-language input (such as `"100 petrol cash"` or `"500 salary to savings"`) via the Google Gemini API (`/api/quick-add`) with an offline regex/keyword fallback parser, inline wallet selector, and one-tap confirmation or edit flow.
- **Spending Insights & Financial Charts** — Interactive Recharts category donut chart (`Where Your Money Went`), daily `Money In vs. Money Out` bar chart, Payment Method Mix breakdown, monthly category budgets, and spending limit alerts.
- **Savings Goals & Milestones** — Dedicated INR targets with wallet-backed contributions, wallet return selection when removing savings, progressive milestone badges (`10%`, `25%`, `50%`, `75%`, `100%`), celebratory unlock notices, and a dynamic Goal Finish-Line Predictor.
- **Friend IOUs** — Tracks money lent (`Owed to Me`) and borrowed (`I Owe`) inside the Transactions view with pending/settled filtering and wallet-linked settlement updates.
- **AI Finance Coach** — Generates coaching cards from the user's real balances, category limits, and goals via Gemini (`/api/insights`) with a deterministic local fallback engine, plus a **Can I Spend This?** checker, **Ask SpendWise AI** Q&A, and cash runway metrics.
- **Student & Employee Modes** — Configures persona-appropriate INR categories, starter wallets, and default monthly limits during onboarding, with a non-destructive mode switcher in the dashboard header.
- **Light & Dark Themes** — Hydration-safe theme toggle persisted in `localStorage` across every view, modal, chart tooltip, and form input.

---

## Tech Stack

| Category | Technology | Role |
| :--- | :--- | :--- |
| **Framework** | Next.js `16.5.0` (App Router, Turbopack), React `19.3.1` | Server-rendered routes (`cacheComponents`, `partialPrefetching`), Server Actions, API handlers |
| **Language** | TypeScript (`^5`) | End-to-end static typing across UI, Server Actions, and API routes |
| **Styling & UI** | Tailwind CSS `4.3.3`, Lucide React | Responsive layouts, Light & Obsidian Dark themes, UI icons |
| **Data Visualization** | Recharts `^3.11.3` | Responsive category donut and daily inflow/outflow bar charts |
| **Backend & Database** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PostgreSQL | Row-level-secured persistence and cookie-backed SSR authentication |
| **AI Integration** | Google Gemini API (`v1beta` REST) | Natural-language Quick Add parsing and personalized AI coaching (`gemini-3.6-flash` fallback chain + deterministic local fallbacks) |
| **Hosting** | Vercel | Live production deployment (`https://spendwise-ai-iota.vercel.app`) |

---

## Project Structure

```text
spendwise-ai/
├── docs/
│   └── screenshots/                # Application screenshots (wise1.png – wise5.png)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── insights/route.ts   # Gemini AI Coach insights & Q&A route
│   │   │   └── quick-add/route.ts  # Gemini natural-language Quick Add parser route
│   │   ├── dashboard/
│   │   │   ├── actions.ts          # Server Actions for wallets, transactions, budgets, goals, IOUs, mode switch
│   │   │   ├── DashboardClient.tsx # Overview, Transactions, Budgets & Goals tabs
│   │   │   └── page.tsx            # Authenticated dashboard SSR data loader
│   │   ├── login/page.tsx          # Email/password Sign In & Sign Up page
│   │   ├── onboarding/
│   │   │   ├── actions.ts          # Persona setup Server Action
│   │   │   ├── OnboardingForm.tsx  # Student / Employee persona and income setup UI
│   │   │   └── page.tsx
│   │   ├── globals.css             # Tailwind v4 setup and custom dark variant
│   │   ├── layout.tsx              # Root layout and theme pre-paint script
│   │   └── page.tsx                # Auth redirect entry (/dashboard or /login)
│   ├── components/
│   │   ├── AddTransactionModal.tsx
│   │   ├── AppShell.tsx
│   │   ├── ConfirmDeleteModal.tsx
│   │   ├── FriendIousPanel.tsx
│   │   ├── InlineAddCategoryForm.tsx
│   │   ├── InsightsPanel.tsx
│   │   ├── MilestoneHighlights.tsx
│   │   ├── QuickAddBar.tsx
│   │   ├── SavingsReturnModal.tsx
│   │   ├── SwitchAccountModeModal.tsx
│   │   └── ThemeToggle.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts           # Browser Supabase client
│   │   │   └── server.ts           # Server/cookie Supabase client
│   │   ├── format.ts               # INR currency and UTC date/month formatters
│   │   ├── gemini-server.ts        # Server-side Gemini REST caller with model fallback
│   │   ├── insights-engine.ts      # Deterministic fallback insights & Q&A engine
│   │   ├── milestones.ts           # Goal milestone badge & monthly wins helpers
│   │   ├── persona-presets.ts      # Student & Employee preset wallets, categories, and budgets
│   │   └── quick-add-parser.ts     # Deterministic Quick Add fallback parser
│   ├── types/
│   │   └── finance.ts              # Shared TypeScript interfaces and enums
│   └── middleware.ts               # Route protection & SSR Supabase session sync
├── supabase/
│   └── migrations/
│       ├── 002_wallets_and_goals.sql
│       └── milestone6_complete.sql
├── eslint.config.mjs
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Installation & Local Setup

### Prerequisites

- Node.js `20+` and `npm`
- A [Supabase](https://supabase.com/) project with Email authentication enabled
- A [Google AI Studio](https://aistudio.google.com/) API key for Gemini features (optional if relying on offline fallbacks)

### Setup Steps

1. **Clone the repository and install dependencies:**

   ```bash
   git clone https://github.com/abdulhafeef/spendwise-ai.git
   cd spendwise-ai
   npm install
   ```

2. **Add your `.env.local` file** (see [Environment Variables](#environment-variables) below).

3. **Set up Supabase:**
   - Enable Email/Password authentication in Supabase (**Authentication -> Providers**).
   - Ensure your project contains the core tables used by the app (`profiles`, `categories`, `budgets`, `transactions`) with RLS enabled, and apply the SQL scripts in `supabase/migrations/` (`002_wallets_and_goals.sql` and `milestone6_complete.sql`) in the Supabase SQL Editor.

4. **Run the development server:**

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000).

### Available Scripts

From `package.json`:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server after building |
| `npm run lint` | Run ESLint (`eslint`) |

---

## Environment Variables

Create a `.env.local` file in the repository root using the exact variable names referenced in `src/lib/supabase/`, `src/middleware.ts`, and `src/lib/gemini-server.ts`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

| Variable | Required | Used By | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Browser, Server, Middleware | Supabase project API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Browser, Server, Middleware | Supabase public anonymous key for client/SSR auth |
| `GEMINI_API_KEY` | Optional (for live AI) | Server API routes only (`/api/quick-add`, `/api/insights`) | Authenticates server requests to Google Gemini (`GOOGLE_API_KEY` is also supported as an alias) |

---

## What I Learned

- **Full-stack Next.js App Router workflows:** Pairing authenticated Server Components and Server Actions with responsive Client Components while managing caching and session redirects cleanly.
- **Database modeling and Row Level Security:** Structuring Postgres tables for wallets, budgets, savings goals, transfers, and IOUs so user data stays isolated via `auth.uid() = user_id` policies.
- **Resilient AI integration:** Grounding Gemini API prompts in user-specific categories and wallets with strict timeouts, structured JSON validation, and deterministic fallback engines when rate-limited or offline.
- **Financial state consistency:** Separating transfers and savings contributions from expense metrics so Available Balance, monthly spend, budget progress, and goal totals remain consistent across creates, edits, settlements, and deletions.
- **UI polish across viewports and themes:** Resolving Tailwind v4 light/dark gradient conflicts, mobile chart sizing/overflow edge cases, and login timeout handling before shipping to Vercel.

---

Built to solve a real everyday problem — turning small daily INR expenses into clear financial visibility and steady savings habits.

- **Live Application:** [https://spendwise-ai-iota.vercel.app](https://spendwise-ai-iota.vercel.app)
- **GitHub Repository:** [https://github.com/abdulhafeef/spendwise-ai](https://github.com/abdulhafeef/spendwise-ai)
