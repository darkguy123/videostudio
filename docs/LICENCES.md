# Licence Assessment

Cartoon Explainer Studio is licensed under the **MIT License** and uses only free, open-source dependencies compatible with browser-only zero-budget deployment.

## 1. Inspected Reference Repositories

| Repository | Licence | Compatibility & Decision |
| :--- | :--- | :--- |
| `rodolphe37/my-motion-studio` | **MIT** | Fully compatible. Used as primary editor reference; copyright notices will be preserved where components are adapted. |
| `pmndrs/react-three-fiber` | **MIT** | Fully compatible. Core 3D rendering library. |
| `jackywest/idea-to-3d` | **MIT** | Fully compatible. Used for deterministic director patterns and CC0 asset conventions. |
| `TylabAI/motionmaster` | **MIT** (wraps **Remotion**) | MotionMaster's own code is MIT, but its runtime depends on Remotion (commercial license restrictions for teams >3) and local FFmpeg. We **do not** use Remotion or server-side FFmpeg. |
| `Sheggyb/AnimStudio` | **AGPL-3.0-or-later** | **Incompatible with MIT redistribution** without relicensing under AGPL-3.0. We **do not** copy or adapt source code from AnimStudio; we only studied its public architecture. |
| `theatre-js/theatre` | `@theatre/core`: **Apache-2.0**<br>`@theatre/studio`: **Proprietary / Commercial** | `@theatre/core` is compatible; `@theatre/studio` is **excluded**. We build our own MIT-licensed timeline UI. |

## 2. Application Runtime Dependencies (Milestone 1)

| Package | Licence | Purpose |
| :--- | :--- | :--- |
| `react`, `react-dom` | MIT | UI framework |
| `react-router-dom` | MIT | Client-side routing & protected routes |
| `three`, `@react-three/fiber`, `@react-three/drei` | MIT | 3D WebGL scene rendering |
| `zustand` | MIT | State management |
| `@supabase/supabase-js` | MIT | Auth, PostgreSQL & Storage client |
| `lucide-react` | ISC | UI icons |
| `tailwindcss`, `autoprefixer`, `postcss`, `vite`, `typescript`, `vitest` | MIT | Styling, build, typechecking & tests |

## 3. Planned 3D & Audio Assets (Milestones 2–6)

- **Kenney Assets** (CC0 1.0 Universal) – public domain, no attribution required (attribution recommended).
- **Quaternius Assets** (CC0 1.0 Universal) – public domain.
- **User-Uploaded GLB/GLTF & Audio** – stored in private user-scoped Supabase Storage buckets; users remain responsible for rights to uploaded files.
