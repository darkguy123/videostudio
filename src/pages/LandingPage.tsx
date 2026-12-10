import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wand2, User, Building2, Clapperboard, Timer, Mic, Film, Menu, X, ChevronDown, Check,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';

const HeroScene = lazy(() => import('../components/HeroScene'));

const features = [
  { icon: Wand2, title: 'AI Script-to-Scene', status: 'Milestone 4', text: 'A free, deterministic, template-based director that splits a script into scenes, characters, actions and camera shots. It is keyword-driven, not unrestricted AI – and every result is editable.' },
  { icon: User, title: '3D Character Studio', status: 'Milestone 2–3', text: 'Cartoon characters plus GLB/GLTF import. Skeletal animation is offered only for characters that are actually rigged.' },
  { icon: Building2, title: 'Environment Builder', status: 'Milestone 2', text: 'Drag-and-drop offices, houses, streets and more, with procedural fallbacks built from basic shapes.' },
  { icon: Clapperboard, title: 'Cinematic Camera', status: 'Milestone 3', text: 'Dolly, pan, orbit, crane, follow and shot presets with keyframes.' },
  { icon: Timer, title: 'Animation Timeline', status: 'Milestone 3', text: 'Scene, character, camera, object, audio and dialogue tracks with keyframes.' },
  { icon: Mic, title: 'AI Voice & Dialogue', status: 'Milestone 5', text: 'Browser text-to-speech (Web Speech API) with an editable approximate lip-sync. Available voices depend on your browser.' },
  { icon: Film, title: 'Video Export', status: 'Milestone 6', text: 'Rendered in your browser to WebM, or MP4 where your browser supports it. No uploads, no cloud rendering.' },
];

const steps = ['Write your script', 'Build your scenes', 'Animate your characters', 'Add voice-over', 'Export your video'];

const faqs = [
  ['Is it really free?', 'Yes. The app is built only on free and open-source tools and free-tier hosting. Because of that, there are usage limits (storage and rendering depend on your device).'],
  ['Do I need to install anything?', 'No. Everything runs in your browser, including 3D rendering and video export.'],
  ['Is the AI Director a real language model?', 'No. It is a deterministic, template-based engine that recognises supported keywords. It is not unrestricted natural-language AI, and you can edit everything manually.'],
  ['Which browsers are supported?', 'Recent Chrome, Edge, Safari and Firefox. MP4 export and some voices depend on browser support; WebM is the fallback.'],
  ['What is working today?', 'This is Milestone 1: accounts, dashboard and cloud project management. The 3D editor, timeline, AI Director, voice and export are being built in later milestones and are marked as such.'],
];

export default function LandingPage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [faq, setFaq] = useState<number | null>(0);
  const links = [['Home', '#home'], ['Features', '#features'], ['How It Works', '#how'], ['Examples', '#examples']];

  return (
    <div id="home" className="min-h-screen bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950/80 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3" aria-label="Main">
          <Logo />
          <ul className="hidden items-center gap-7 text-sm md:flex">
            {links.map(([l, h]) => <li key={l}><a href={h} className="text-slate-300 hover:text-white">{l}</a></li>)}
          </ul>
          <div className="hidden items-center gap-3 md:flex">
            {user ? <Link to="/app" className="btn-primary">Open Dashboard</Link> : (<>
              <Link to="/login" className="text-sm text-slate-300 hover:text-white">Login</Link>
              <Link to="/register" className="btn-primary">Get Started</Link></>)}
          </div>
          <button className="md:hidden" aria-label="Toggle menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </nav>
        {open && (
          <div className="space-y-3 border-t border-white/10 px-4 py-4 md:hidden">
            {links.map(([l, h]) => <a key={l} href={h} onClick={() => setOpen(false)} className="block text-slate-300">{l}</a>)}
            <Link to="/login" className="block text-slate-300">Login</Link>
            <Link to="/register" className="btn-primary w-full">Get Started</Link>
          </div>
        )}
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent-soft">Free · Browser-based · No install</span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
            Turn Your Ideas Into <span className="bg-gradient-to-r from-accent-soft to-accent-warm bg-clip-text text-transparent">Animated 3D Stories.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-400">
            Write a script, let the template-based AI Director draft a storyboard, then build, animate and export 3D cartoon explainer videos – all in your browser, using free technology only.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-6 py-3 text-base">Start Creating Free</Link>
            <a href="#features" className="btn-secondary px-6 py-3 text-base">Explore Features</a>
          </div>
        </div>
        <div className="card aspect-[4/3] overflow-hidden bg-gradient-to-br from-navy-700 to-navy-900">
          <Suspense fallback={<div className="grid h-full place-items-center text-slate-500">Loading 3D scene…</div>}>
            <HeroScene />
          </Suspense>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-4 py-20">
        <h2 className="text-3xl font-bold text-white">Everything for explainer videos</h2>
        <p className="mt-2 max-w-2xl text-slate-400">Each feature shows its real status, so you always know what is available today.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, status }) => (
            <div key={title} className="card p-6">
              <div className="flex items-center justify-between">
                <Icon className="text-accent-soft" />
                <span className="rounded bg-white/5 px-2 py-0.5 text-xs text-slate-400">Planned · {status}</span>
              </div>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-4 py-20">
        <h2 className="text-3xl font-bold text-white">How it works</h2>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s, i) => (
            <li key={s} className="card p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent font-bold text-white">{i + 1}</span>
              <p className="mt-3 font-medium text-white">{s}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="examples" className="mx-auto max-w-7xl px-4 py-20">
        <h2 className="text-3xl font-bold text-white">Showcase</h2>
        <p className="mt-2 max-w-2xl text-slate-400">
          Sample explainer videos and interactive scene, character and environment previews will appear here as the editor and export ship (Milestones 2–6). The animated scene above is a live 3D render; there are no fake videos on this page.
        </p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {['Corporate office', 'City street', 'Classroom'].map((n) => (
            <div key={n} className="card p-5">
              <div className="grid aspect-video place-items-center rounded-lg bg-navy-900 text-sm text-slate-500">Preview arrives with the asset library (Milestone 2)</div>
              <p className="mt-3 font-medium text-white">{n}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-3xl px-4 py-20">
        <div className="card border-accent/40 p-8 text-center">
          <h2 className="text-3xl font-bold text-white">Free Forever</h2>
          <p className="mt-2 text-slate-400">No paid tiers. No subscriptions.</p>
          <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-sm">
            {['Built entirely on free & open-source technology', 'Cloud projects stored on a free-tier database (storage limits apply)', 'Rendering happens on your device – speed and max resolution depend on it', 'Voices come from your browser – no paid voice APIs'].map((t) => (
              <li key={t} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-accent-mint" />{t}</li>
            ))}
          </ul>
          <Link to="/register" className="btn-primary mt-8 px-6 py-3">Start Creating Free</Link>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-20">
        <h2 className="text-3xl font-bold text-white">FAQ</h2>
        <div className="mt-8 space-y-3">
          {faqs.map(([q, a], i) => (
            <div key={q} className="card">
              <button className="flex w-full items-center justify-between p-4 text-left font-medium text-white" aria-expanded={faq === i} onClick={() => setFaq(faq === i ? null : i)}>
                {q}<ChevronDown className={`transition ${faq === i ? 'rotate-180' : ''}`} />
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
            {[['About', '/about'], ['Documentation', '/docs'], ['Privacy Policy', '/privacy'], ['Terms of Service', '/terms'], ['Contact', '/contact']].map(([l, h]) => (
              <li key={l}><Link to={h} className="hover:text-white">{l}</Link></li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
