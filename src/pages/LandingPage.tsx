import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Wand2, User, Globe, Timer, Mic, Share2, Menu, X, ChevronDown, Check, Sparkles, ArrowRight, Play, Layers, Zap, Film,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LandingVideoSamples } from '../components/LandingVideoSamples';
import { CREDIT_TOPUP_PACK, PRICING_PLANS } from '../lib/credits';
import { useAuth } from '../lib/auth';

const HeroScene = lazy(() => import('../components/HeroScene'));

const QUICK_PROMPTS = [
  { label: '🏥 Clinic Explainer', prompt: 'A doctor explains healthy habits to a patient in a hospital with park trees' },
  { label: '🚗 City Driving Car', prompt: 'A city street with a driving car and park trees on a hill' },
  { label: '🏫 Classroom Story', prompt: 'A teacher welcomes a student in a school classroom and waves hello' },
  { label: '📱 9:16 Pitch Short', prompt: 'A presenter explains product growth in a modern office' },
];

const STUDIO_METRICS = [
  { value: '12+', label: 'Rigged 3D Characters' },
  { value: '60 FPS', label: 'Browser Timeline & Gizmos' },
  { value: '16:9 & 9:16', label: 'Widescreen & Shorts Export' },
  { value: '0 Queues', label: '100% Client-Side WebGL' },
];

const features = [
  {
    icon: Wand2,
    title: 'One-Sentence AI Autopilot',
    badge: 'Prompt-to-Video',
    text: 'Type a single prompt and watch the AI Director generate multi-scene scripts, rigged characters, animated driving cars, plants, terrain, and camera shots.',
  },
  {
    icon: User,
    title: 'Consistent 3D Characters',
    badge: '12+ Rigged Chars',
    text: 'Keep characters consistent across every episode with 12+ rigged Three.js characters, custom outfits, expressions, and GLB/GLTF skeletal animation.',
  },
  {
    icon: Globe,
    title: 'GitHub 3D Library & Drag-Drop',
    badge: 'aaPanel /library',
    text: 'Import 3D characters, vehicles, plants, terrain, and buildings from any GitHub repo, save to your aaPanel /library, and drag-and-drop anywhere in 3D.',
  },
  {
    icon: Timer,
    title: 'Multi-Track Keyframe Timeline',
    badge: '60 FPS',
    text: 'Choreograph characters, driving vehicles, camera presets (dolly, orbit, closeup), audio tracks, and subtitles on a precision timeline.',
  },
  {
    icon: Mic,
    title: 'AI Voiceover & Lip-Sync',
    badge: 'TTS + Kokoro',
    text: 'Generate natural voiceovers with Web Speech API or self-hosted Kokoro TTS with automatic phoneme jaw lip-sync and burned-in subtitles.',
  },
  {
    icon: Share2,
    title: 'Publish Straight to Social',
    badge: 'Shorts · Reels · TikTok',
    text: 'Compile your full 3D video in-browser to WebM/MP4, preview it in a pop-up player, and publish directly to YouTube Shorts, TikTok, Instagram, and Facebook.',
  },
];

const workflowSteps = [
  {
    num: '01',
    icon: Sparkles,
    title: 'Feed Your Prompt or Script',
    desc: 'Write one sentence or a multi-scene script. Choose 16:9 widescreen or 9:16 vertical Shorts.',
  },
  {
    num: '02',
    icon: Layers,
    title: 'Customize Characters & 3D World',
    desc: 'Drag and drop rigged characters, driving cars, plants, terrain, and GitHub 3D models anywhere in the scene.',
  },
  {
    num: '03',
    icon: Film,
    title: 'Compile & Publish Everywhere',
    desc: 'Render your full video with audio & lip-sync, preview it instantly, and publish straight to social accounts.',
  },
];

const faqs = [
  ['Is it really free?', 'Yes. Cartoon Explainer Studio runs in your browser using open-source Three.js, React Three Fiber, Web Audio, and MediaRecorder—with zero paid AI or rendering subscriptions.'],
  ['Can I create videos from a single prompt?', 'Yes. Enter one sentence in the Prompt-to-Video Wizard to auto-generate scenes, rigged characters, driving vehicles, plants/terrain, dialogue, and lip-sync.'],
  ['Can I import 3D assets from GitHub?', 'Yes. Use the built-in 3D Library tab or Asset Library page to scan any public GitHub repository for .glb models and save them to your aaPanel /library folder.'],
  ['Can I publish directly to TikTok, YouTube Shorts, Instagram & Facebook?', 'Yes. When your video finishes compiling, a preview popup opens with one-click social publish buttons for all four platforms.'],
];

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [faq, setFaq] = useState<number | null>(0);
  const [heroPrompt, setHeroPrompt] = useState('');

  const links = [
    ['Video Samples', '#examples'],
    ['How It Works', '#how'],
    ['Features', '#features'],
    ['Pricing', '#pricing'],
    ['FAQ', '#faq'],
  ];

  const handleHeroPromptSubmit = (e: FormEvent) => {
    e.preventDefault();
    const target = user ? '/app' : '/register';
    const q = heroPrompt.trim() ? `?prompt=${encodeURIComponent(heroPrompt.trim())}` : '';
    navigate(`${target}${q}`);
  };

  return (
    <div id="home" className="relative min-h-screen overflow-x-hidden bg-[#050814] text-slate-100">
      {/* Ambient studio lighting */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[560px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.24),transparent_65%)]" />
      <div className="pointer-events-none fixed right-0 top-32 z-0 h-[440px] w-[440px] rounded-full bg-fuchsia-600/12 blur-[130px]" />
      <div className="pointer-events-none fixed left-0 top-[520px] z-0 h-[360px] w-[360px] rounded-full bg-cyan-500/10 blur-[120px]" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050814]/80 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3" aria-label="Main">
          <Logo />
          <ul className="hidden items-center gap-7 text-sm md:flex">
            {links.map(([l, h]) => (
              <li key={l}>
                <a href={h} className="text-slate-300 transition hover:text-white">{l}</a>
              </li>
            ))}
          </ul>
          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <Link to="/app" className="btn-primary !py-2 text-xs">Open Studio</Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-slate-300 transition hover:text-white">Sign In</Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95"
                >
                  Create Free
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            className="rounded-lg border border-white/10 p-1.5 text-slate-300 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </nav>
        {open && (
          <div className="space-y-3 border-t border-white/10 bg-[#050814]/95 px-4 py-4 backdrop-blur-xl md:hidden">
            {links.map(([l, h]) => (
              <a key={l} href={h} onClick={() => setOpen(false)} className="block py-1 text-sm text-slate-300 hover:text-white">
                {l}
              </a>
            ))}
            <div className="flex flex-col gap-2 pt-2">
              {user ? (
                <Link to="/app" className="btn-primary w-full justify-center">Open Studio</Link>
              ) : (
                <>
                  <Link to="/login" className="btn-secondary w-full justify-center">Sign In</Link>
                  <Link to="/register" className="btn-primary w-full justify-center">Create Free</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 pb-12 pt-12 lg:grid-cols-12 lg:py-20">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
            <Sparkles size={13} className="text-fuchsia-400" /> All-in-One AI 3D Animation &amp; Video Studio
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Turn One Sentence Into{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-amber-300 bg-clip-text text-transparent">
              Animated 3D Videos.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Direct animated explainers, driving car scenes, and 9:16 Shorts with consistent 3D characters, GitHub 3D models, lip-sync voices, and direct social publishing—all inside your browser.
          </p>

          {/* Prompt Bar */}
          <form
            onSubmit={handleHeroPromptSubmit}
            className="mt-7 flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/[0.05] p-2 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl sm:flex-row sm:items-center"
          >
            <input
              type="text"
              aria-label="Describe your 3D video"
              value={heroPrompt}
              onChange={(e) => setHeroPrompt(e.target.value)}
              placeholder="Describe your video: e.g. A doctor talks to a patient near a driving car…"
              className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95"
            >
              <Wand2 size={15} /> Generate Video <ArrowRight size={14} />
            </button>
          </form>

          {/* Quick-Start Prompt Chips */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">Try:</span>
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => setHeroPrompt(qp.prompt)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white"
              >
                {qp.label}
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> No credit card</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> 12+ Rigged Characters</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> 16:9 &amp; 9:16 Export</span>
            <a href="#examples" className="inline-flex items-center gap-1.5 font-semibold text-indigo-300 transition hover:text-white">
              <Play size={12} className="fill-current" /> Watch Live Samples
            </a>
          </div>
        </div>

        {/* Live 3D Hero Stage */}
        <div className="relative lg:col-span-6">
          <div className="rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/15 via-navy-900 to-navy-950 p-1.5 shadow-2xl shadow-indigo-500/15">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-navy-950">
              <Suspense fallback={<div className="grid h-full place-items-center text-sm text-slate-400">Loading 3D studio…</div>}>
                <HeroScene />
              </Suspense>
              <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Live Interactive 3D Viewport
              </div>
              <div className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-white/10 bg-black/60 px-3 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md">
                WebGL2 · Three.js · Drag to Orbit
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Metrics Strip */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-6">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur md:grid-cols-4">
          {STUDIO_METRICS.map((m) => (
            <div key={m.label} className="px-3 py-1 text-center md:text-left">
              <p className="bg-gradient-to-r from-white to-indigo-200 bg-clip-text text-xl font-extrabold text-transparent sm:text-2xl">
                {m.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{m.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Video Samples Showcase */}
      <LandingVideoSamples />

      {/* 3-Step Workflow */}
      <section id="how" className="mx-auto max-w-7xl px-4 py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-300">
            <Zap size={12} /> Simple Workflow
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            From Idea to Published Video in 3 Steps
          </h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {workflowSteps.map((st) => {
            const StepIcon = st.icon;
            return (
              <div key={st.num} className="card relative overflow-hidden border-white/10 bg-navy-900/70 p-6 transition hover:border-indigo-400/35">
                <div className="flex items-center justify-between">
                  <span className="bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-3xl font-black text-transparent">
                    {st.num}
                  </span>
                  <div className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-indigo-300">
                    <StepIcon size={18} />
                  </div>
                </div>
                <h3 className="mt-4 text-lg font-bold text-white">{st.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{st.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Studio Capabilities */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-fuchsia-300">
            Studio Capabilities
          </span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Everything You Need to Direct 3D Stories
          </h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, badge, text }) => (
            <div key={title} className="card border-white/10 bg-navy-900/60 p-6 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400/40">
              <div className="flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300">
                  <Icon size={20} />
                </div>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  {badge}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing & Credits */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-20">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Simple NGN Pricing · Paystack Powered</span>
          <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Choose Your Plan &amp; Export Credits</h2>
          <p className="mt-2 text-sm text-slate-400">
            Start with 100 free credits. Exporting a 30-second video costs 100 credits. Need more? Top up 600 credits anytime for ₦1,000.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`card flex flex-col justify-between p-6 ${
                plan.popular
                  ? 'border-indigo-400/60 bg-gradient-to-b from-indigo-950/60 to-navy-900 shadow-xl shadow-indigo-500/15'
                  : 'border-white/10 bg-navy-900/70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  {plan.popular && (
                    <span className="rounded-full bg-indigo-500 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      Popular
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">{plan.tagline}</p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white">
                    {plan.priceNgn === 0 ? 'Free' : `₦${plan.priceNgn.toLocaleString()}`}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-emerald-300">{plan.credits.toLocaleString()} credits</p>
                <ul className="mt-5 space-y-2 text-xs text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={user ? '/app/billing' : '/register'}
                className={`mt-6 w-full justify-center text-center text-xs font-semibold ${
                  plan.popular ? 'btn-primary' : 'btn-secondary'
                }`}
              >
                {plan.priceNgn === 0 ? 'Start Free (100 Credits)' : `Get ${plan.name}`}
              </Link>
            </div>
          ))}
        </div>

        <div className="card mt-8 flex flex-wrap items-center justify-between gap-4 border-amber-400/30 bg-amber-500/10 p-6">
          <div>
            <h3 className="text-base font-bold text-white">{CREDIT_TOPUP_PACK.name} — ₦{CREDIT_TOPUP_PACK.priceNgn.toLocaleString()}</h3>
            <p className="text-xs text-slate-300">{CREDIT_TOPUP_PACK.description} Pay securely with Paystack.</p>
          </div>
          <Link to={user ? '/app/billing' : '/register'} className="btn-primary text-xs">
            Buy 600 Credits for ₦1,000 <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-20">
        <h2 className="text-center text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div className="mt-8 space-y-3">
          {faqs.map(([q, a], i) => (
            <div key={q} className="card border-white/10 bg-navy-900/60">
              <button
                type="button"
                className="flex w-full items-center justify-between p-4 text-left font-medium text-white"
                aria-expanded={faq === i}
                onClick={() => setFaq(faq === i ? null : i)}
              >
                {q}
                <ChevronDown className={`shrink-0 transition ${faq === i ? 'rotate-180' : ''}`} />
              </button>
              {faq === i && <p className="px-4 pb-4 text-sm leading-relaxed text-slate-400">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="mx-auto max-w-5xl px-4 pb-20">
        <div className="relative overflow-hidden rounded-3xl border border-indigo-400/30 bg-gradient-to-r from-indigo-950/80 via-navy-900 to-fuchsia-950/70 p-8 text-center shadow-2xl sm:p-12">
          <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-50" />
          <div className="relative z-10">
            <h2 className="text-2xl font-extrabold text-white sm:text-4xl">
              Ready to Direct Your First 3D Story?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
              Start with 100 free credits—no credit card required. Generate scenes from a prompt, customize in 3D, and export in seconds.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to={user ? '/app' : '/register'} className="btn-primary">
                <Sparkles size={15} /> {user ? 'Open 3D Studio' : 'Start Creating Free'}
              </Link>
              <a href="#examples" className="btn-secondary">
                <Play size={14} className="fill-current" /> Explore Video Samples
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-400 md:flex-row">
          <Logo />
          <ul className="flex flex-wrap justify-center gap-5">
            {[
              ['About', '/about'],
              ['Documentation', '/docs'],
              ['Privacy Policy', '/privacy'],
              ['Terms of Service', '/terms'],
              ['Contact', '/contact'],
              ['Admin', '/admin'],
            ].map(([l, h]) => (
              <li key={l}>
                <Link to={h} className="transition hover:text-white">{l}</Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Cartoon Explainer Studio</p>
        </div>
      </footer>
    </div>
  );
}
