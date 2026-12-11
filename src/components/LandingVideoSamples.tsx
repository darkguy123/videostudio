import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Clapperboard, Film, Pause, Play, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
import { buildProjectFromPromptScript, generateScriptFromPrompt } from '../lib/promptToVideo';
import { ProceduralCharacter, ProceduralEnvironment, ProceduralProp } from './editor/ProceduralAssets';

type SampleCategory =
  | 'All'
  | 'AI Animation Series'
  | 'Explainer Videos'
  | 'Kids Stories'
  | 'Trailers & Action'
  | 'Social Shorts';

interface VideoSample {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<SampleCategory, 'All'>;
  duration: string;
  aspect: '16:9' | '9:16';
  prompt: string;
  tags: string[];
  gradient: string;
  accentGlow: string;
  badgeColor: string;
}

const SAMPLES: VideoSample[] = [
  {
    id: 'sample-hospital',
    title: 'Clinic Health Explainer',
    subtitle: 'Doctor & patient dialogue with automatic lip-sync and park backdrop',
    category: 'Explainer Videos',
    duration: '0:12',
    aspect: '16:9',
    prompt: 'A doctor explains healthy habits to a patient in a hospital with park trees',
    tags: ['Doctor', 'Patient', 'Hospital', 'Lip-Sync'],
    gradient: 'from-cyan-500/30 via-blue-600/20 to-navy-950',
    accentGlow: 'group-hover:shadow-cyan-500/20',
    badgeColor: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/15',
  },
  {
    id: 'sample-city-drive',
    title: 'City Street & Driving Car',
    subtitle: 'Animated driving vehicle, urban buildings, and rolling hill terrain',
    category: 'Trailers & Action',
    duration: '0:14',
    aspect: '16:9',
    prompt: 'A city street with a driving car and park trees on a hill',
    tags: ['Driving Car', 'City Street', 'Hill Terrain'],
    gradient: 'from-rose-500/30 via-orange-500/20 to-navy-950',
    accentGlow: 'group-hover:shadow-rose-500/20',
    badgeColor: 'text-rose-300 border-rose-400/35 bg-rose-500/15',
  },
  {
    id: 'sample-school',
    title: 'Classroom Science Story',
    subtitle: 'Teacher welcoming a student with expressive hand-wave animation',
    category: 'Kids Stories',
    duration: '0:15',
    aspect: '16:9',
    prompt: 'A teacher welcomes a student in a school classroom and waves hello',
    tags: ['Teacher', 'Student', 'Classroom'],
    gradient: 'from-amber-500/30 via-yellow-500/15 to-navy-950',
    accentGlow: 'group-hover:shadow-amber-500/20',
    badgeColor: 'text-amber-300 border-amber-400/35 bg-amber-500/15',
  },
  {
    id: 'sample-series',
    title: 'Village Chief Wisdom Series',
    subtitle: 'Episodic storytelling with consistent 3D characters & custom outfits',
    category: 'AI Animation Series',
    duration: '0:16',
    aspect: '16:9',
    prompt: 'A traditional chief talks with Zainab in a village park on a hill',
    tags: ['Chief', 'Zainab', 'Village Park'],
    gradient: 'from-emerald-500/30 via-teal-600/20 to-navy-950',
    accentGlow: 'group-hover:shadow-emerald-500/20',
    badgeColor: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/15',
  },
  {
    id: 'sample-shorts',
    title: '60s Startup Pitch Short',
    subtitle: 'Vertical 9:16 format ready for YouTube Shorts, Reels & TikTok',
    category: 'Social Shorts',
    duration: '0:10',
    aspect: '9:16',
    prompt: 'A presenter explains product growth in a modern office',
    tags: ['9:16 Vertical', 'Presenter', 'Office'],
    gradient: 'from-fuchsia-500/30 via-purple-600/20 to-navy-950',
    accentGlow: 'group-hover:shadow-fuchsia-500/20',
    badgeColor: 'text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/15',
  },
  {
    id: 'sample-shop',
    title: 'Market Delivery Story',
    subtitle: 'Shopkeeper & customer interaction with passing traffic outside',
    category: 'Explainer Videos',
    duration: '0:12',
    aspect: '9:16',
    prompt: 'A shopkeeper helps a customer at a shop with a driving car outside',
    tags: ['Shopkeeper', 'Customer', 'Driving Car'],
    gradient: 'from-indigo-500/30 via-violet-600/20 to-navy-950',
    accentGlow: 'group-hover:shadow-indigo-500/20',
    badgeColor: 'text-indigo-300 border-indigo-400/35 bg-indigo-500/15',
  },
];

const CATEGORIES: SampleCategory[] = [
  'All',
  'AI Animation Series',
  'Explainer Videos',
  'Kids Stories',
  'Trailers & Action',
  'Social Shorts',
];

function SampleSceneRunner({
  prompt,
  aspect,
  playing,
  resetSignal,
  onTime,
}: {
  prompt: string;
  aspect: '16:9' | '9:16';
  playing: boolean;
  resetSignal: number;
  onTime: (t: number, duration: number, subtitle: string) => void;
}) {
  const doc = useMemo(() => {
    const script = generateScriptFromPrompt(prompt, { sceneCount: 1 });
    return buildProjectFromPromptScript(script, { aspectRatio: aspect });
  }, [prompt, aspect]);

  const scene = doc.scenes[0];
  const [t, setT] = useState(0);

  useEffect(() => {
    setT(0);
    onTime(0, scene.duration, '');
  }, [resetSignal, scene.duration]);

  useFrame((_, delta) => {
    if (!playing) return;
    setT((prev) => {
      const next = prev + Math.min(delta, 0.05);
      const wrapped = next >= scene.duration ? 0 : next;
      const sub = scene.subtitles?.find((s) => wrapped >= s.startTime && wrapped <= s.endTime)?.text ?? '';
      onTime(wrapped, scene.duration, sub);
      return wrapped;
    });
  });

  return (
    <>
      <color attach="background" args={[scene.backgroundColor || '#0b1226']} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[6, 10, 6]} intensity={1.5} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#0f172a" roughness={0.95} />
      </mesh>
      {scene.objects.map((obj) => (
        <group key={obj.id} position={obj.position} rotation={obj.rotation} scale={obj.scale}>
          {obj.kind === 'character' && <ProceduralCharacter obj={obj} currentTime={t} dialogueLines={scene.dialogueLines} />}
          {obj.kind === 'environment' && <ProceduralEnvironment obj={obj} />}
          {obj.kind === 'prop' && <ProceduralProp obj={obj} currentTime={t} />}
        </group>
      ))}
      <OrbitControls enablePan={false} autoRotate={playing} autoRotateSpeed={0.55} target={[0, 1.1, 0]} />
    </>
  );
}

export function LandingVideoSamples() {
  const [category, setCategory] = useState<SampleCategory>('All');
  const [activeSample, setActiveSample] = useState<VideoSample | null>(null);
  const [playing, setPlaying] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [subtitle, setSubtitle] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(12);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeSample) {
      setSubtitle('');
      setElapsed(0);
      setPlaying(true);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeSample]);

  // Progressive enhancement fallback for browsers without <dialog closedby="any"> (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const filtered = useMemo(
    () => SAMPLES.filter((s) => category === 'All' || s.category === category),
    [category],
  );

  const spotlight = SAMPLES[1]; // City Street & Driving Car spotlight

  return (
    <section id="examples" className="relative mx-auto max-w-7xl px-4 py-20">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/10 px-3.5 py-1 text-xs font-medium text-fuchsia-300">
            <Film size={13} /> Live 3D Video Showcase
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Real-Time 3D Samples Generated From Prompts
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Every sample below renders live in WebGL straight from a one-sentence prompt. Click any card to inspect the 3D scene, orbit the camera, or remix it in the studio.
          </p>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Video sample categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/25'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Featured Cinema Spotlight (shown on 'All') */}
      {category === 'All' && (
        <div className="mt-8 overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-indigo-950/70 via-navy-900/90 to-navy-950 p-1 shadow-2xl shadow-indigo-500/10">
          <div className="grid items-center gap-6 rounded-[22px] bg-[#070b1a]/80 p-5 sm:p-7 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <button
                type="button"
                onClick={() => setActiveSample(spotlight)}
                className={`group relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${spotlight.gradient} p-5 text-left transition hover:border-indigo-400/50`}
              >
                <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200">
                    <Sparkles size={12} /> Featured 3D Render
                  </span>
                  <span className="rounded-md bg-black/60 px-2.5 py-1 font-mono text-[11px] text-slate-200 backdrop-blur">
                    {spotlight.aspect} · {spotlight.duration} · 60 FPS
                  </span>
                </div>

                <div className="relative z-10 my-auto flex flex-col items-center gap-2">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white shadow-2xl backdrop-blur-md transition duration-200 group-hover:scale-110 group-hover:bg-indigo-500">
                    <Play size={26} className="ml-1 fill-current" />
                  </div>
                  <span className="text-xs font-medium text-slate-200/90">Click to launch interactive 3D player</span>
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/55 px-3.5 py-2 backdrop-blur-md">
                  <span className="text-xs text-slate-200">“{spotlight.prompt}”</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                    <Volume2 size={12} /> Auto Audio + Subtitles
                  </span>
                </div>
              </button>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                <Clapperboard size={14} /> {spotlight.category}
              </div>
              <h3 className="text-2xl font-bold text-white sm:text-3xl">{spotlight.title}</h3>
              <p className="text-sm leading-relaxed text-slate-400">{spotlight.subtitle}</p>
              <div className="flex flex-wrap gap-2">
                {spotlight.tags.map((tag) => (
                  <span key={tag} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="button" onClick={() => setActiveSample(spotlight)} className="btn-primary text-xs">
                  <Play size={14} className="fill-current" /> Watch Live 3D
                </button>
                <Link
                  to={`/register?prompt=${encodeURIComponent(spotlight.prompt)}`}
                  className="btn-secondary text-xs"
                >
                  <Sparkles size={14} /> Remix This Scene
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Samples Grid */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((sample) => (
          <article
            key={sample.id}
            className={`group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-navy-900/75 shadow-xl transition duration-200 hover:-translate-y-1 hover:border-indigo-400/50 ${sample.accentGlow}`}
          >
            <button
              type="button"
              onClick={() => setActiveSample(sample)}
              className={`relative flex aspect-video w-full flex-col justify-between overflow-hidden bg-gradient-to-br ${sample.gradient} p-4 text-left`}
            >
              <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-55" />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur ${sample.badgeColor}`}>
                  {sample.category}
                </span>
                <span className="rounded-md bg-black/60 px-2 py-0.5 font-mono text-[10px] text-slate-200 backdrop-blur">
                  {sample.aspect} · {sample.duration}
                </span>
              </div>

              <div className="relative z-10 mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-xl backdrop-blur-md transition duration-200 group-hover:scale-110 group-hover:bg-indigo-500">
                <Play size={22} className="ml-0.5 fill-current" />
              </div>

              <p className="relative z-10 line-clamp-2 rounded-lg border border-white/10 bg-black/55 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur">
                “{sample.prompt}”
              </p>
            </button>

            <div className="flex flex-1 flex-col justify-between gap-3 p-4">
              <div>
                <h3 className="font-semibold text-white">{sample.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{sample.subtitle}</p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                <div className="flex flex-wrap gap-1">
                  {sample.tags.slice(0, 2).map((tag) => (
                    <span key={tag} className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                      {tag}
                    </span>
                  ))}
                </div>
                <Link
                  to={`/register?prompt=${encodeURIComponent(sample.prompt)}`}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition hover:border-indigo-400 hover:bg-indigo-500/20"
                >
                  Remix
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Native Accessible Modal Dialog for Live 3D Video Preview */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={titleId}
        onClose={() => setActiveSample(null)}
        className="m-auto w-[min(92vw,52rem)] rounded-2xl border border-indigo-500/40 bg-navy-950 p-5 text-slate-100 shadow-2xl"
      >
        {activeSample && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  {activeSample.category} · Live 3D Render ({activeSample.aspect})
                </span>
                <h1 id={titleId} className="text-lg font-bold text-white">
                  {activeSample.title}
                </h1>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                className="btn-secondary !p-2"
                aria-label="Close sample preview"
              >
                <X size={16} />
              </button>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
              <Suspense fallback={<div className="grid h-full place-items-center text-slate-400">Loading 3D video…</div>}>
                <Canvas shadows dpr={[1, 1.5]} camera={{ position: [4.5, 3.2, 6.5], fov: 45 }}>
                  <SampleSceneRunner
                    prompt={activeSample.prompt}
                    aspect={activeSample.aspect}
                    playing={playing}
                    resetSignal={resetSignal}
                    onTime={(t, dur, sub) => {
                      setElapsed(t);
                      setDuration(dur);
                      setSubtitle(sub);
                    }}
                  />
                </Canvas>
              </Suspense>
              {subtitle && (
                <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 rounded-lg bg-black/80 px-4 py-1.5 text-center text-xs font-medium text-white backdrop-blur">
                  {subtitle}
                </div>
              )}
              <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] text-slate-200 backdrop-blur">
                {elapsed.toFixed(1)}s / {duration.toFixed(0)}s
              </div>
              {/* Progress bar */}
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
                <div
                  className="h-full bg-gradient-to-r from-indigo-400 to-fuchsia-400 transition-[width] duration-75"
                  style={{ width: `${Math.min(100, (elapsed / Math.max(1, duration)) * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="btn-secondary !px-3 !py-1.5 text-xs"
                >
                  {playing ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Play</>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetSignal((n) => n + 1);
                    setPlaying(true);
                  }}
                  className="btn-secondary !px-3 !py-1.5 text-xs"
                >
                  <RotateCcw size={13} /> Restart
                </button>
              </div>

              <Link
                to={`/register?prompt=${encodeURIComponent(activeSample.prompt)}`}
                className="btn-primary !py-2 text-xs"
              >
                <Sparkles size={14} /> Create Video With This Prompt
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
