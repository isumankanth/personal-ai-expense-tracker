# Personal AI Expense Tracker

Mobile-first personal expense management PWA supporting natural-language text and voice input in **Tamil (`ta-IN`)** and **English (`en-IN`)**, local-first IndexedDB persistence with **Dexie.js**, **Groq AI** structured extraction, **Supabase PostgreSQL + Auth + RLS**, and **Recharts** analytics in **INR (`₹`, `Asia/Kolkata`)**.

> "Spend money. Speak naturally. Automatically record it."

## Features

- **Voice & Natural Language Entry**: Speak in Tamil or English via Web Speech API or type naturally; server-side Groq AI extracts amount, description, category, date/time, payment method, and multi-expense splits for explicit confirmation.
- **Local-First Offline Queue**: Dexie.js IndexedDB stores expenses immediately (`pending` → `syncing` → `synced` / `failed`) and syncs cleanly with `POST /api/sync` when online.
- **Supabase Auth & PostgreSQL RLS**: Sign up, login, logout, password reset, and row-level isolated tables (`profiles`, `categories`, `expenses`, `budgets`, `sync_metadata`).
- **Analytics, Budgets & Export**: Recharts spending trends, monthly comparison reports, monthly/category budgets with threshold alerts (`50%`/`75%`/`90%`/`100%`), CSV export/import preview, and JSON backup/restore.
- **Installable PWA**: Web App Manifest, PNG/SVG icons, and static-shell Service Worker (`public/sw.js`) that never caches `/api/*` financial responses.

## Environment Variables

Copy `.env.example` to `.env.local` (for local dev) and configure the same keys in **Vercel Project Settings → Environment Variables**:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Database Setup (Supabase)

Run `supabase/migrations/001_initial_schema.sql` in your **Supabase Dashboard → SQL Editor** to create the tables, indexes, RLS policies, and new-user default category trigger.

## Local Development

```bash
npm install
npm run dev
```

## Testing & Build

```bash
npm test
npm run lint
npm run build
```

## Vercel Deployment Checklist

1. Push the repository to GitHub (`.env` is gitignored).
2. Import the GitHub repository in **Vercel → Add New Project**.
3. Add all environment variables from `.env.example` in Vercel (set `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` URL).
4. Deploy.
5. In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to `https://<your-app>.vercel.app` and add `https://<your-app>.vercel.app/auth/callback` under **Redirect URLs**.
