import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Wand2, User, Globe, Timer, Mic, Share2, Menu, X, ChevronDown, Check, Sparkles, ArrowRight, Play,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LandingVideoSamples } from '../components/LandingVideoSamples';
import { CREDIT_TOPUP_PACK, PRICING_PLANS } from '../lib/credits';
import { useAuth } from '../lib/auth';

const HeroScene = lazy(() => import('../components/HeroScene'));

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
    title: 'Feed Your Prompt or Script',
    desc: 'Write one sentence or a multi-scene script. Choose 16:9 widescreen or 9:16 vertical Shorts.',
  },
  {
    num: '02',
    title: 'Customize Characters & 3D World',
    desc: 'Drag and drop rigged characters, driving cars, plants, terrain, and GitHub 3D models anywhere in the scene.',
  },
  {
    num: '03',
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
    ['Features', '#features'],
    ['Video Samples', '#examples'],
    ['How It Works', '#how'],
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
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.22),transparent_65%)]" />
      <div className="pointer-events-none fixed right-0 top-40 -z-0 h-[420px] w-[420px] rounded-full bg-fuchsia-600/10 blur-[120px]" />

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
              <Link to="/app" className="btn-primary">Open Studio</Link>
            ) : (
              <>
                <Link to="/login" className="text-sm text-slate-300 hover:text-white">Sign In</Link>
                <Link to="/register" className="rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-95">
                  Create Free
                </Link>
              </>
            )}
          </div>
          <button className="md:hidden" aria-label="Toggle menu" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </nav>
        {open && (
          <div className="space-y-3 border-t border-white/10 px-4 py-4 md:hidden">
            {links.map(([l, h]) => (
              <a key={l} href={h} onClick={() => setOpen(false)} className="block text-slate-300">{l}</a>
            ))}
            <Link to="/login" className="block text-slate-300">Sign In</Link>
            <Link to="/register" className="btn-primary w-full justify-center">Create Free</Link>
          </div>
        )}
      </header>

      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 lg:grid-cols-2 lg:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
            <Sparkles size={13} className="text-fuchsia-400" /> All-in-One AI 3D Animation &amp; Video Studio
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Turn One Sentence Into{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-amber-300 bg-clip-text text-transparent">
              Animated 3D Videos.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Create animated series, explainers, driving car scenes, and viral 9:16 Shorts with consistent 3D characters, GitHub 3D assets, lip-sync voices, and direct social publishing—all free in your browser.
          </p>

          <form
            onSubmit={handleHeroPromptSubmit}
            className="mt-7 flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/[0.04] p-2 shadow-2xl backdrop-blur sm:flex-row sm:items-center"
          >
            <input
              type="text"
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

          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> No credit card</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> 12+ Rigged Characters</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> 16:9 &amp; 9:16 Export</span>
            <a href="#examples" className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-white">
              <Play size={12} className="fill-current" /> Watch Live Samples
            </a>
          </div>
        </div>

        <div className="relative">
          <div className="card aspect-[4/3] overflow-hidden border-indigo-500/30 bg-gradient-to-br from-navy-800 to-navy-950 shadow-2xl shadow-indigo-500/10">
            <Suspense fallback={<div className="grid h-full place-items-center text-slate-500">Loading 3D studio…</div>}>
              <HeroScene />
            </Suspense>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur">
            ● Live Interactive 3D Viewport
          </div>
        </div>
      </section>

      <LandingVideoSamples />

      <section id="how" className="mx-auto max-w-7xl px-4 py-20">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-indigo-400">Simple Workflow</span>
          <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">From Idea to Published Video in 3 Steps</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {workflowSteps.map((st) => (
            <div key={st.num} className="card relative overflow-hidden border-white/10 bg-navy-900/70 p-6">
              <span className="bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-3xl font-black text-transparent">
                {st.num}
              </span>
              <h3 className="mt-3 text-lg font-bold text-white">{st.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-4 py-20">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-fuchsia-400">Studio Capabilities</span>
          <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Everything You Need to Direct 3D Stories</h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, badge, text }) => (
            <div key={title} className="card border-white/10 bg-navy-900/60 p-6 transition hover:border-indigo-400/40">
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
                  ? 'border-indigo-400/60 bg-gradient-to-b from-indigo-950/60 to-navy-900 shadow-xl shadow-indigo-500/10'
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

        <div className="mt-8 card flex flex-wrap items-center justify-between gap-4 border-amber-400/30 bg-amber-500/10 p-6">
          <div>
            <h3 className="text-base font-bold text-white">{CREDIT_TOPUP_PACK.name} — ₦{CREDIT_TOPUP_PACK.priceNgn.toLocaleString()}</h3>
            <p className="text-xs text-slate-300">{CREDIT_TOPUP_PACK.description} Pay securely with Paystack.</p>
          </div>
          <Link to={user ? '/app/billing' : '/register'} className="btn-primary text-xs">
            Buy 600 Credits for ₦1,000 <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-20">
        <h2 className="text-center text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div className="mt-8 space-y-3">
          {faqs.map(([q, a], i) => (
            <div key={q} className="card border-white/10 bg-navy-900/60">
              <button
                className="flex w-full items-center justify-between p-4 text-left font-medium text-white"
                aria-expanded={faq === i}
                onClick={() => setFaq(faq === i ? null : i)}
              >
                {q}
                <ChevronDown className={`transition ${faq === i ? 'rotate-180' : ''}`} />
              </button>
              {faq === i && <p className="px-4 pb-4 text-sm text-slate-400">{a}</p>}
            </div>
          ))}
        </div>
      </section>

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
                <Link to={h} className="hover:text-white">{l}</Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Cartoon Explainer Studio</p>
        </div>
      </footer>
    </div>
  );
}
