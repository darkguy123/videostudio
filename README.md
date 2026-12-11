# Cartoon Explainer Studio

A free, open-source, browser-based 3D cartoon explainer video studio built with React, TypeScript, Tailwind CSS, React Three Fiber, Three.js, and Supabase.

## Features & Milestones

- **Public SaaS Landing & Auth**: Interactive 3D cartoon hero scene (`HeroScene.tsx`), Supabase Authentication (registration, email verification, login, logout, password reset), and protected multi-user Dashboard
- **3D Cartoon Editor**: React Three Fiber viewport with transform gizmos (`W`/`E`/`R`), drag-and-drop placement, GLB/GLTF import, procedural 12-character rigged library, GitHub 3D asset library, and natural command bar
- **Multi-Track Timeline & Keyframes**: Object keyframes, `AnimationMixer` clip sequencing, cinematic camera presets & track, collapsible responsive timeline with pointer-capture scrubbing
- **AI Director & Prompt-to-Video**: Deterministic script-to-storyboard-to-3D-scene generator (`PromptVideoWizard`, `AIDirectorModal`)
- **Voice, Audio & Lip-Sync**: Web Speech API TTS, Web Audio API tracks, approximate editable lip-sync, and subtitles
- **Browser Video Export & History**: In-browser `MediaRecorder` WebM/MP4 export with audio mixing, export job history, Paystack credits, and aaPanel storage integration
- **Reliability & Polish**: Cloud autosave + local IndexedDB version history, local crash-recovery drafts, WebGL context loss recovery, keyboard shortcuts modal (`?`), and responsive mobile panels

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
