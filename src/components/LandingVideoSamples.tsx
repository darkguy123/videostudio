import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Film, Play, Sparkles, X } from 'lucide-react';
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
  category: Exclude<SampleCategory, 'All'>;
  duration: string;
  aspect: '16:9' | '9:16';
  prompt: string;
  gradient: string;
  badgeColor: string;
}

const SAMPLES: VideoSample[] = [
  {
    id: 'sample-hospital',
    title: 'Clinic Health Explainer',
    category: 'Explainer Videos',
    duration: '0:12',
    aspect: '16:9',
    prompt: 'A doctor explains healthy habits to a patient in a hospital with park trees',
    gradient: 'from-cyan-500/25 via-blue-600/20 to-navy-900',
    badgeColor: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  },
  {
    id: 'sample-city-drive',
    title: 'City Street & Driving Car',
    category: 'Trailers & Action',
    duration: '0:14',
    aspect: '16:9',
    prompt: 'A city street with a driving car and park trees on a hill',
    gradient: 'from-rose-500/25 via-orange-500/20 to-navy-900',
    badgeColor: 'text-rose-300 border-rose-400/30 bg-rose-500/10',
  },
  {
    id: 'sample-school',
    title: 'Classroom Science Story',
    category: 'Kids Stories',
    duration: '0:15',
    aspect: '16:9',
    prompt: 'A teacher welcomes a student in a school classroom and waves hello',
    gradient: 'from-amber-500/25 via-yellow-500/15 to-navy-900',
    badgeColor: 'text-amber-300 border-amber-400/30 bg-amber-500/10',
  },
  {
    id: 'sample-series',
    title: 'Village Chief Wisdom Series',
    category: 'AI Animation Series',
    duration: '0:16',
    aspect: '16:9',
    prompt: 'A traditional chief talks with Zainab in a village park on a hill',
    gradient: 'from-emerald-500/25 via-teal-600/20 to-navy-900',
    badgeColor: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
  },
  {
    id: 'sample-shorts',
    title: '60s Startup Pitch Short',
    category: 'Social Shorts',
    duration: '0:10',
    aspect: '9:16',
    prompt: 'A presenter explains product growth in a modern office',
    gradient: 'from-fuchsia-500/25 via-purple-600/20 to-navy-900',
    badgeColor: 'text-fuchsia-300 border-fuchsia-400/30 bg-fuchsia-500/10',
  },
  {
    id: 'sample-shop',
    title: 'Market Delivery Story',
    category: 'Explainer Videos',
    duration: '0:12',
    aspect: '9:16',
    prompt: 'A shopkeeper helps a customer at a shop with a driving car outside',
    gradient: 'from-indigo-500/25 via-violet-600/20 to-navy-900',
    badgeColor: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/10',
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
  onTime,
}: {
  prompt: string;
  aspect: '16:9' | '9:16';
  onTime: (t: number, subtitle: string) => void;
}) {
  const doc = useMemo(() => {
    const script = generateScriptFromPrompt(prompt, { sceneCount: 1 });
    return buildProjectFromPromptScript(script, { aspectRatio: aspect });
  }, [prompt, aspect]);

  const scene = doc.scenes[0];
  const [t, setT] = useState(0);

  useFrame((_, delta) => {
    setT((prev) => {
      const next = prev + Math.min(delta, 0.05);
      const wrapped = next >= scene.duration ? 0 : next;
      const sub = scene.subtitles?.find((s) => wrapped >= s.startTime && wrapped <= s.endTime)?.text ?? '';
      onTime(wrapped, sub);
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
      <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.6} target={[0, 1.1, 0]} />
    </>
  );
}

export function LandingVideoSamples() {
  const [category, setCategory] = useState<SampleCategory>('All');
  const [activeSample, setActiveSample] = useState<VideoSample | null>(null);
  const [subtitle, setSubtitle] = useState('');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setSubtitle('');
    setElapsed(0);
  }, [activeSample]);

  const filtered = useMemo(
    () => SAMPLES.filter((s) => category === 'All' || s.category === category),
    [category],
  );

  return (
    <section id="examples" className="mx-auto max-w-7xl px-4 py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-1 text-xs font-medium text-fuchsia-300">
            <Film size={12} /> Live 3D Video Samples
          </span>
          <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
            Watch What You Can Create in Seconds
          </h2>
          <p className="mt-2 max-w-2xl text-slate-400">
            Click any sample to launch a live, real-time 3D animated preview generated directly from a one-sentence prompt.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/25'
                  : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((sample) => (
          <div
            key={sample.id}
            className="group relative overflow-hidden rounded-2xl border border-white/10 bg-navy-900/80 transition hover:-translate-y-1 hover:border-indigo-400/50"
          >
            <button
              type="button"
              onClick={() => setActiveSample(sample)}
              className={`relative flex aspect-video w-full flex-col justify-between bg-gradient-to-br ${sample.gradient} p-4 text-left`}
            >
              <div className="flex items-center justify-between">
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${sample.badgeColor}`}>
                  {sample.category}
                </span>
                <span className="rounded bg-black/50 px-2 py-0.5 text-[10px] font-mono text-slate-200">
                  {sample.aspect} · {sample.duration}
                </span>
              </div>

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white shadow-xl backdrop-blur transition group-hover:scale-110 group-hover:bg-indigo-500">
                <Play size={22} className="ml-0.5 fill-current" />
              </div>

              <p className="line-clamp-2 rounded-lg bg-black/45 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur">
                “{sample.prompt}”
              </p>
            </button>

            <div className="flex items-center justify-between p-4">
              <div>
                <h3 className="font-semibold text-white">{sample.title}</h3>
                <p className="text-xs text-slate-400">Real-time 3D scene · Auto-lip-sync</p>
              </div>
              <Link
                to={`/register?prompt=${encodeURIComponent(sample.prompt)}`}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:border-indigo-400 hover:bg-indigo-500/20"
              >
                Remix
              </Link>
            </div>
          </div>
        ))}
      </div>

      {activeSample && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setActiveSample(null)}
        >
          <div
            className="card w-full max-w-3xl overflow-hidden border-indigo-500/40 bg-navy-950 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  {activeSample.category} · Live 3D Render
                </span>
                <h3 className="text-lg font-bold text-white">{activeSample.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSample(null)}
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
                    onTime={(t, sub) => {
                      setElapsed(t);
                      setSubtitle(sub);
                    }}
                  />
                </Canvas>
              </Suspense>
              {subtitle && (
                <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-black/75 px-4 py-1.5 text-center text-xs font-medium text-white backdrop-blur">
                  {subtitle}
                </div>
              )}
              <div className="pointer-events-none absolute right-3 top-3 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {elapsed.toFixed(1)}s
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-400">Prompt: “{activeSample.prompt}”</p>
              <Link
                to={`/register?prompt=${encodeURIComponent(activeSample.prompt)}`}
                className="btn-primary !py-2 text-xs"
              >
                <Sparkles size={14} /> Create Video With This Prompt
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
