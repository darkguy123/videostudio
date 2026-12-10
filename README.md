# Cartoon Explainer Studio

A free, open-source, browser-based 3D cartoon explainer video studio built with React, TypeScript, Tailwind CSS, React Three Fiber, Three.js, and Supabase.

## Current Status: Milestone 1

- Public SaaS landing page with interactive 3D cartoon hero scene (`HeroScene.tsx`)
- Supabase Authentication: registration, email verification, login, logout, password reset
- Protected multi-user Dashboard: create, rename, duplicate, open, and delete projects; account settings; asset/template library views
- Complete PostgreSQL + RLS + private Storage migration (`supabase/migrations/0001_init.sql`)
- Cloudflare Pages deployment configuration (`public/_redirects`, `wrangler.toml`)

See `docs/ARCHITECTURE.md`, `docs/INTEGRATION_PLAN.md`, `docs/LICENCES.md`, and `docs/DEPLOYMENT.md`.

## Local Development

```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

## Scripts

- `npm run typecheck` – TypeScript check
- `npm test` – Vitest unit tests
- `npm run build` – Typecheck and production build to `dist/`
