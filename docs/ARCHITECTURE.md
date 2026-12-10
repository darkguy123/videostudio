# Architecture Assessment – Cartoon Explainer Studio

## 1. System Overview

Cartoon Explainer Studio is a **100% browser-based, zero-budget** 3D cartoon explainer video creation platform. Every interactive capability—3D scene editing, keyframe animation, deterministic script-to-scene direction, Web Speech API voice synthesis, and WebM/MP4 video export—runs inside the user's browser without local servers, native installers, or paid cloud APIs.

```
┌────────────────────────────────────────────────────────────────────┐
│                        Browser (SPA / Vite)                        │
│  React 19 + TypeScript + Tailwind CSS + React Router + Zustand     │
│                                                                    │
│  ┌──────────────┐  ┌───────────────────┐  ┌─────────────────────┐  │
│  │ Public Site  │  │ Protected Studio  │  │ 3D & Media Engine   │  │
│  │ Landing, FAQ │  │ Dashboard, CRUD   │  │ R3F / Three.js      │  │
│  │ Showcase     │  │ Settings, Assets  │  │ AnimationMixer      │  │
│  └──────┬───────┘  └─────────┬─────────┘  │ Web Speech / Audio  │  │
│         │                    │            │ MediaRecorder       │  │
└─────────┼────────────────────┼────────────┴─────────────────────┘  │
          │                    │ HTTPS (Anon Key + User JWT)         │
          ▼                    ▼                                     │
┌────────────────────────────────────────────────────────────────────┐
│                   Supabase Free Tier (Cloud)                       │
│  • Auth (Email/Password, Verification, Password Reset)             │
│  • PostgreSQL + Row Level Security (RLS)                           │
│  • Private Storage Bucket (`user-assets/<user_id>/...`)            │
└────────────────────────────────────────────────────────────────────┘
```

## 2. Deployment & Online-Only Constraints

- **Static Hosting**: Built with `vite build` to `dist/` and deployed on **Cloudflare Pages** (free tier) with SPA fallback (`public/_redirects`).
- **No Local Runtime**: No Node.js, Python, Blender, or local FFmpeg server is required at runtime.
- **No Paid Services**: Zero paid AI APIs, zero paid TTS/video APIs, zero cloud rendering queues.

## 3. Data & Persistence Model

- **Cloud Persistence**: Supabase PostgreSQL stores user profiles, projects (with versioned `schema_version` + `document` JSONB), `project_scenes`, `characters`, `environments`, `animation_clips`, `audio_assets`, `project_assets`, `export_jobs`, and `user_preferences`.
- **Object Storage**: Large binary assets (GLB/GLTF models, audio files, thumbnails, exported previews) live in the private `user-assets` Supabase Storage bucket scoped to `<user_id>/...`, never inside PostgreSQL rows.
- **Security**: Every table enables Row Level Security (RLS) with `auth.uid() = user_id` (or `id` on `profiles`), plus restrictive insert policies on child tables (`project_scenes`, `export_jobs`) verifying parent project ownership. The `service_role` key is never present in frontend code.
- **Optional Local Recovery Cache**: IndexedDB (via Dexie in Milestone 2) will serve strictly as an optional local draft recovery cache for unsaved edits, while Supabase remains the source of truth.

## 4. Performance Strategy (8GB RAM / Apple M1 Target)

- Route-level and component-level code splitting (`React.lazy` for `HeroScene` and future 3D editor).
- Manual Vite chunk splitting (`three`, `@react-three/fiber` + `@react-three/drei`, `@supabase/supabase-js`).
- Capped `dpr={[1, 1.5]}` on Three.js canvases.
- Future milestones will enforce lazy GLB loading, scene-level asset disposal (`geometry.dispose()`, `material.dispose()`), instanced meshes for repeated props, and low-resolution preview rendering.
