# Repository Integration Plan

We inspected all reference repositories before writing application code. Rather than blindly merging repositories with incompatible licenses or local-server assumptions, we adopt a clean modular integration strategy.

| Reference Repository | What We Reuse / Adapt | What We Build From Scratch |
| :--- | :--- | :--- |
| **`rodolphe37/my-motion-studio`** (MIT) | Primary architectural reference for the browser-based editor: Zustand store patterns, `Canvas3D` R3F viewport structure, `Timeline`, `LeftToolbar`, `RightPanels`, `ExportModal`, `useAutoSave`, and `useKeyboardShortcuts`. | Multi-user cloud persistence (Supabase Auth, PostgreSQL + RLS, Storage) replacing local-only IndexedDB as primary storage; cartoon-explainer-specific character/environment/dialogue tracks. |
| **`pmndrs/react-three-fiber`** (MIT) | Core declarative 3D scene graph, render loop (`useFrame`), pointer events, and `@react-three/drei` helpers (`Float`, `ContactShadows`, `OrbitControls`, `TransformControls`). | Cartoon shader/material presets, procedural building/character fallbacks, and memory-safe resource disposal wrappers. |
| **`Sheggyb/AnimStudio`** (AGPL-3.0-or-later) | **Architecture study only** (no code copied due to AGPL-3.0): how rigged GLTF skeletons, `THREE.AnimationMixer` clip blending, and `GLTFExporter` workflows are structured. | Clean MIT-licensed character controller, rig detector (never claiming skeletal animation on unrigged meshes), clip sequencer, and blend-tree in TypeScript. |
| **`jackywest/idea-to-3d`** (MIT) | Deterministic script-to-beat director concepts, shot motivation (tracking, push-in, pan, establishing), CC0 asset organization, and timeline/clipping audit ideas. | Browser-only TypeScript AI Director engine (Milestone 4) with keyword/template parsing, storyboard editor, and zero Node/Puppeteer/local-server dependencies. |
| **`theatre-js/theatre`** (Core: Apache-2.0) | `@theatre/core` keyframe/sheet/sequence concepts for camera and object choreography. | Custom lightweight timeline UI & keyframe store (avoiding `@theatre/studio`'s separate license). |
| **`TylabAI/motionmaster`** (MIT; uses Remotion) | **Architecture study only**: `motion-schema` structured scene JSON and semantic-cut timeline concepts. | Browser-native `MediaRecorder` / WebCodecs exporter (Milestone 6). We explicitly exclude Remotion and server-side FFmpeg. |

## Milestone Rollout

1. **Milestone 1 (Current)**: Docs, DB schema + RLS, public landing page with live 3D hero, Supabase Auth (register, login, email verification, password reset), protected multi-user dashboard, Cloudflare Pages config.
2. **Milestone 2**: 3D Editor shell adapted from `my-motion-studio`, R3F viewport, transform gizmos, GLB/GLTF import, procedural & CC0 environment/character libraries, cloud autosave.
3. **Milestone 3**: Multi-track timeline, keyframe engine, character `AnimationMixer` clip sequencing, cinematic camera presets & keyframes.
4. **Milestone 4**: Deterministic template-based AI Director (script -> storyboard -> 3D scenes).
5. **Milestone 5**: Web Speech API TTS, Web Audio API tracks, approximate editable lip-sync.
6. **Milestone 6**: In-browser `MediaRecorder` / WebCodecs video export (WebM + MP4 where supported) with audio mixing.
7. **Milestone 7**: Memory optimization, mobile polish, security audit, production QA.
