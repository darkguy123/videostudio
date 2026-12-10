# Deployment Guide (Zero-Budget Online Setup)

Cartoon Explainer Studio deploys as a static SPA to **Cloudflare Pages** (free tier) backed by **Supabase** (free tier).

## 1. Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the full contents of `supabase/migrations/0001_init.sql`.
   - This creates all 10 tables (`profiles`, `user_preferences`, `projects`, `project_scenes`, `project_assets`, `characters`, `environments`, `animation_clips`, `audio_assets`, `export_jobs`), indexes, `updated_at` triggers, Row Level Security (RLS) policies, and the private `user-assets` storage bucket.
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to your Cloudflare Pages URL (e.g. `https://cartoon-explainer-studio.pages.dev`).
   - Add `https://cartoon-explainer-studio.pages.dev/**` (and `http://localhost:5173/**` for development) to **Redirect URLs**.
4. Copy **Project URL** and **anon public key** from **Project Settings → API**. Never use the `service_role` key in the frontend.

## 2. Cloudflare Pages Deployment

1. Push this repository to GitHub (free).
2. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Configure build settings:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add Environment Variables (Production & Preview):
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
5. Deploy. `public/_redirects` (`/* /index.html 200`) handles client-side React Router routes.
