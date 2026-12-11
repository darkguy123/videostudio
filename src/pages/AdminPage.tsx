import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes, Check, Cloud, Coins, Copy, Database, Download, FolderKanban, HardDrive,
  KeyRound, LayoutDashboard, Loader2, Lock, LogOut, Share2, ShieldAlert, Trash2, Video, Wifi,
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig, saveSupabaseOverride } from '../lib/supabase';
import { getAaPanelConfig, saveAaPanelConfig, testAaPanelHealth } from '../lib/aapanelStorage';
import { addCreditsToUser, ADMIN_EMAIL, ADMIN_SESSION_KEY, listAllLocalWallets, PRICING_PLANS, type PlanId } from '../lib/credits';
import { CHARACTER_LIBRARY } from '../lib/characterLibrary';
import { GITHUB_3D_CATALOG } from '../lib/githubAssetLibrary';
import { getSocialAccounts } from '../lib/socialPublish';
import { Logo } from '../components/Logo';

const AdminLibrariesTab = lazy(() =>
  import('../components/admin/AdminLibrariesTab').then((m) => ({ default: m.AdminLibrariesTab })),
);
const AdminProjectsExportsTab = lazy(() =>
  import('../components/admin/AdminProjectsExportsTab').then((m) => ({ default: m.AdminProjectsExportsTab })),
);
const AdminIntegrationsTab = lazy(() =>
  import('../components/admin/AdminIntegrationsTab').then((m) => ({ default: m.AdminIntegrationsTab })),
);

const ADMIN_USER = 'Admin';
const ADMIN_PASS = 'Amadarkguy123456789';

const CF_STORAGE_KEY = 'ces_cf_config';
const CF_TOKEN_SESSION_KEY = 'ces_cf_api_token_session';

type AdminTab = 'overview' | 'libraries' | 'projects' | 'users' | 'integrations' | 'infra';

const TABS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'libraries', label: 'Libraries & 3D Assets', icon: Boxes },
  { id: 'projects', label: 'Projects & Exports', icon: FolderKanban },
  { id: 'users', label: 'Users & Credits', icon: Coins },
  { id: 'integrations', label: 'Social & TTS', icon: Share2 },
  { id: 'infra', label: 'Infrastructure', icon: Database },
];

function isAdminUnlocked() {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

function loadCfConfig() {
  if (typeof window === 'undefined') {
    return { accountId: '', project: 'cartoon-explainer-studio', url: 'https://cartoon-explainer-studio.pages.dev', token: '' };
  }
  try {
    const raw = window.localStorage.getItem(CF_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { accountId?: string; project?: string; url?: string }) : {};
    const token = window.sessionStorage.getItem(CF_TOKEN_SESSION_KEY) ?? '';
    return {
      accountId: parsed.accountId ?? '',
      project: parsed.project || 'cartoon-explainer-studio',
      url: parsed.url || 'https://cartoon-explainer-studio.pages.dev',
      token,
    };
  } catch {
    return { accountId: '', project: 'cartoon-explainer-studio', url: 'https://cartoon-explainer-studio.pages.dev', token: '' };
  }
}

export default function AdminPage({ standalone = false }: { standalone?: boolean }) {
  const [unlocked, setUnlocked] = useState(() => isAdminUnlocked());
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [sbConfig, setSbConfig] = useState(() => getSupabaseConfig());
  const [sbUrl, setSbUrl] = useState(sbConfig.url);
  const [sbAnon, setSbAnon] = useState(sbConfig.anonKey);
  const [sbStatus, setSbStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testingSb, setTestingSb] = useState(false);

  const initialCf = loadCfConfig();
  const [cfAccountId, setCfAccountId] = useState(initialCf.accountId);
  const [cfApiToken, setCfApiToken] = useState(initialCf.token);
  const [cfProject, setCfProject] = useState(initialCf.project);
  const [cfUrl, setCfUrl] = useState(initialCf.url);
  const [cfStatus, setCfStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testingCf, setTestingCf] = useState(false);

  const initialAa = getAaPanelConfig();
  const [aaUrl, setAaUrl] = useState(initialAa.url);
  const [aaToken, setAaToken] = useState(initialAa.token);
  const [aaStatus, setAaStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testingAa, setTestingAa] = useState(false);

  const [copied, setCopied] = useState<'env' | 'wrangler' | null>(null);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantAmount, setGrantAmount] = useState(500);
  const [grantPlan, setGrantPlan] = useState<PlanId>('starter');
  const [grantMsg, setGrantMsg] = useState<string | null>(null);
  const [wallets, setWallets] = useState(() => listAllLocalWallets());

  const envLocalText = [
    '# Local environment configuration (gitignored - never commit)',
    '# Public browser-safe Supabase values:',
    `VITE_SUPABASE_URL=${sbUrl.trim() || 'https://YOUR-PROJECT.supabase.co'}`,
    `VITE_SUPABASE_ANON_KEY=${sbAnon.trim() || 'YOUR-ANON-PUBLIC-KEY'}`,
    '',
    '# Cloudflare Pages deploy-time credentials (no VITE_ prefix so Vite never bundles them):',
    `CLOUDFLARE_ACCOUNT_ID=${cfAccountId.trim() || 'YOUR_CLOUDFLARE_ACCOUNT_ID'}`,
    `CLOUDFLARE_API_TOKEN=${cfApiToken.trim() || 'YOUR_CLOUDFLARE_API_TOKEN'}`,
    `CLOUDFLARE_PAGES_PROJECT=${cfProject.trim() || 'cartoon-explainer-studio'}`,
    `# Production URL: ${cfUrl.trim() || 'https://cartoon-explainer-studio.pages.dev'}`,
    '',
  ].join('\n');

  const wranglerCmd = `CLOUDFLARE_ACCOUNT_ID="${cfAccountId.trim() || 'YOUR_ACCOUNT_ID'}" CLOUDFLARE_API_TOKEN="${cfApiToken.trim() || 'YOUR_API_TOKEN'}" npx wrangler pages deploy dist --project-name="${cfProject.trim() || 'cartoon-explainer-studio'}"`;

  const testAndSaveSupabase = async () => {
    const cleanUrl = sbUrl.trim();
    const cleanKey = sbAnon.trim();
    if (!cleanUrl.startsWith('https://') || !cleanKey) {
      setSbStatus({ ok: false, msg: 'Enter a valid https:// Supabase Project URL and anon public key.' });
      return;
    }
    setTestingSb(true);
    setSbStatus(null);
    try {
      const client = createClient(cleanUrl, cleanKey);
      const { error } = await client.auth.getSession();
      if (error) throw error;
      saveSupabaseOverride(cleanUrl, cleanKey);
      setSbConfig(getSupabaseConfig());
      setSbStatus({
        ok: true,
        msg: 'Connected live! The app is now using these Supabase credentials immediately — no reload required.',
      });
    } catch (err) {
      setSbStatus({ ok: false, msg: err instanceof Error ? err.message : 'Failed to reach Supabase.' });
    } finally {
      setTestingSb(false);
    }
  };

  const clearOverride = () => {
    saveSupabaseOverride('', '');
    setSbUrl('');
    setSbAnon('');
    setSbConfig(getSupabaseConfig());
    setSbStatus({ ok: true, msg: 'Live browser override cleared.' });
  };

  const saveCloudflareLive = async () => {
    window.localStorage.setItem(
      CF_STORAGE_KEY,
      JSON.stringify({ accountId: cfAccountId.trim(), project: cfProject.trim(), url: cfUrl.trim() }),
    );
    if (cfApiToken.trim()) {
      window.sessionStorage.setItem(CF_TOKEN_SESSION_KEY, cfApiToken.trim());
    } else {
      window.sessionStorage.removeItem(CF_TOKEN_SESSION_KEY);
    }

    if (!cfAccountId.trim() || !cfApiToken.trim()) {
      setCfStatus({
        ok: true,
        msg: 'Cloudflare Pages project settings saved in this browser. Add Account ID & API Token to test or deploy via Wrangler.',
      });
      return;
    }

    setTestingCf(true);
    setCfStatus(null);
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId.trim())}/pages/projects/${encodeURIComponent(cfProject.trim())}`,
        { headers: { Authorization: `Bearer ${cfApiToken.trim()}` } },
      );
      const data = (await res.json()) as { success?: boolean; errors?: { message: string }[]; result?: { subdomain?: string } };
      if (!res.ok || !data.success) {
        throw new Error(data.errors?.[0]?.message ?? `Cloudflare API returned HTTP ${res.status}`);
      }
      if (data.result?.subdomain) {
        const liveUrl = `https://${data.result.subdomain}`;
        setCfUrl(liveUrl);
        window.localStorage.setItem(
          CF_STORAGE_KEY,
          JSON.stringify({ accountId: cfAccountId.trim(), project: cfProject.trim(), url: liveUrl }),
        );
      }
      setCfStatus({ ok: true, msg: `Verified live Cloudflare Pages project "${cfProject.trim()}" and updated deployment config.` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request failed';
      setCfStatus({
        ok: true,
        msg: `Saved Cloudflare Pages config locally (token kept in session only). Browser direct API check note: ${msg} (Cloudflare API often blocks browser CORS — use the Wrangler command below to deploy).`,
      });
    } finally {
      setTestingCf(false);
    }
  };

  const copyText = async (text: string, which: 'env' | 'wrangler') => {
    await navigator.clipboard.writeText(text);
    setCopied(which);
    setTimeout(() => setCopied(null), 2000);
  };

  const downloadEnvLocal = () => {
    const blob = new Blob([envLocalText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '.env.local';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdminLogin = (e: FormEvent) => {
    e.preventDefault();
    const u = loginUser.trim();
    if ((u === ADMIN_USER || u.toLowerCase() === ADMIN_EMAIL) && loginPass === ADMIN_PASS) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      setUnlocked(true);
      setLoginError(null);
      setLoginPass('');
    } else {
      setLoginError('Invalid Admin username/email or password.');
    }
  };

  const handleGrantCredits = async (e: FormEvent) => {
    e.preventDefault();
    const email = grantEmail.trim();
    if (!email) return;
    const updated = await addCreditsToUser(email, grantAmount, grantPlan);
    setWallets(listAllLocalWallets());
    setGrantMsg(`Granted ${grantAmount} credits to ${email} (new balance: ${updated.credits}).`);
  };

  const lockAdmin = () => {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setUnlocked(false);
    setLoginUser('');
    setLoginPass('');
  };

  if (!unlocked) {
    return (
      <div className={standalone ? 'grid min-h-screen place-items-center bg-gradient-to-b from-navy-950 to-navy-900 px-4 py-10' : 'grid min-h-[70vh] place-items-center px-4 py-10'}>
        <div className="w-full max-w-md">
          {standalone && (
            <div className="mb-6 flex justify-center">
              <Logo />
            </div>
          )}
          <div className="card p-7">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-accent/20 text-accent-soft">
                <Lock size={18} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">Admin Access</h1>
                <p className="text-xs text-slate-400">Sign in to manage the platform, libraries &amp; infrastructure</p>
              </div>
            </div>

            <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
              {loginError && (
                <p role="alert" className="rounded-lg border border-red-400/25 bg-red-500/15 p-3 text-sm text-red-200">
                  {loginError}
                </p>
              )}
              <div>
                <label className="label" htmlFor="admin-user">Username or Admin Email</label>
                <input
                  id="admin-user"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Admin or valentinoboss18@gmail.com"
                  className="input"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="admin-pass">Password</label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                <KeyRound size={16} /> Enter Admin Panel
              </button>
            </form>

            {standalone && (
              <div className="mt-5 flex justify-between text-xs text-slate-400">
                <Link to="/" className="hover:text-white">Home</Link>
                <Link to="/login" className="hover:text-white">User Login</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const connectedSocialCount = Object.values(getSocialAccounts()).filter((a) => Boolean(a?.accessToken)).length;

  return (
    <div className={standalone ? 'min-h-screen px-4 py-8' : ''}>
      <div className="mx-auto max-w-5xl space-y-6">
        {standalone && (
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <Logo />
            <div className="flex gap-2">
              <Link to="/app" className="btn-primary !py-1.5">
                <Video size={14} /> Enter 3D Studio &amp; Make Videos
              </Link>
              <Link to="/login" className="btn-secondary !py-1.5">Back to Login</Link>
              <button type="button" onClick={lockAdmin} className="btn-secondary !py-1.5">
                <LogOut size={14} /> Lock
              </button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Platform Admin Console</h1>
            <p className="mt-1 text-sm text-slate-300">
              Manage 3D libraries, projects, exports, user credits, social integrations, and live infrastructure.
              {' '}Admin (<code className="text-accent-mint">{ADMIN_EMAIL}</code>) has <strong>unlimited credits</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/app" className="btn-primary !py-1.5 text-xs">
              <Video size={14} /> Enter 3D Studio
            </Link>
            {!standalone && (
              <button type="button" onClick={lockAdmin} className="btn-secondary !py-1.5 text-xs">
                <LogOut size={14} /> Lock Admin
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3" aria-label="Admin sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                activeTab === id
                  ? 'bg-accent text-white shadow-lg shadow-indigo-500/20'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </nav>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="card p-5">
                <p className="text-xs text-slate-400">Supabase Backend</p>
                <p className="mt-1 text-lg font-bold text-white">{sbConfig.configured ? `Connected (${sbConfig.source})` : 'Not configured'}</p>
                <button type="button" onClick={() => setActiveTab('infra')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  Configure Infrastructure →
                </button>
              </div>
              <div className="card p-5">
                <p className="text-xs text-slate-400">aaPanel Storage (`/library` &amp; `/exported`)</p>
                <p className="mt-1 text-lg font-bold text-white">{aaUrl.startsWith('http') ? 'Configured' : 'Not configured'}</p>
                <button type="button" onClick={() => setActiveTab('libraries')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  Manage 3D Libraries →
                </button>
              </div>
              <div className="card p-5">
                <p className="text-xs text-slate-400">Built-in Characters &amp; 3D Catalog</p>
                <p className="mt-1 text-lg font-bold text-white">{CHARACTER_LIBRARY.length} Chars · {GITHUB_3D_CATALOG.length} GLB Assets</p>
                <button type="button" onClick={() => setActiveTab('libraries')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  Import / Inspect Assets →
                </button>
              </div>
              <div className="card p-5">
                <p className="text-xs text-slate-400">Tracked User Credit Wallets</p>
                <p className="mt-1 text-lg font-bold text-white">{wallets.length} Wallet{wallets.length === 1 ? '' : 's'}</p>
                <button type="button" onClick={() => setActiveTab('users')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  Grant Credits →
                </button>
              </div>
              <div className="card p-5">
                <p className="text-xs text-slate-400">Connected Social Accounts</p>
                <p className="mt-1 text-lg font-bold text-white">{connectedSocialCount} / 4 Platforms</p>
                <button type="button" onClick={() => setActiveTab('integrations')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  Manage Social &amp; TTS →
                </button>
              </div>
              <div className="card p-5">
                <p className="text-xs text-slate-400">Projects &amp; Render Queue</p>
                <p className="mt-1 text-lg font-bold text-white">Studio &amp; Export History</p>
                <button type="button" onClick={() => setActiveTab('projects')} className="mt-3 text-xs font-medium text-indigo-300 hover:text-white">
                  View Projects &amp; Exports →
                </button>
              </div>
            </div>

            <div className="card flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
              <div>
                <p className="font-semibold text-white">Studio Quick Links</p>
                <p className="text-slate-400">Jump directly into any creative studio page.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/app/projects" className="btn-secondary !py-1.5 text-xs">Projects</Link>
                <Link to="/app/assets" className="btn-secondary !py-1.5 text-xs">Asset Library</Link>
                <Link to="/app/characters" className="btn-secondary !py-1.5 text-xs">Character Studio</Link>
                <Link to="/app/voice" className="btn-secondary !py-1.5 text-xs">Voice Studio</Link>
                <Link to="/app/export" className="btn-secondary !py-1.5 text-xs">Export Manager</Link>
              </div>
            </div>
          </div>
        )}

        {/* Libraries & 3D Assets Tab */}
        {activeTab === 'libraries' && (
          <Suspense fallback={<div className="grid h-40 place-items-center"><Loader2 className="animate-spin text-accent-soft" /></div>}>
            <AdminLibrariesTab />
          </Suspense>
        )}

        {/* Projects & Exports Tab */}
        {activeTab === 'projects' && (
          <Suspense fallback={<div className="grid h-40 place-items-center"><Loader2 className="animate-spin text-accent-soft" /></div>}>
            <AdminProjectsExportsTab />
          </Suspense>
        )}

        {/* Users & Credits Tab */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <section className="card space-y-4 p-6">
              <div className="flex items-center gap-2">
                <Coins size={18} className="text-amber-300" />
                <h2 className="text-lg font-semibold text-white">User Credits Manager (Grant Credits)</h2>
              </div>
              <p className="text-xs text-slate-400">
                Give export credits to any user by email. Exporting a 30s video costs 100 credits; Admin has unlimited credits.
              </p>
              <form onSubmit={handleGrantCredits} className="grid gap-3 sm:grid-cols-4">
                <input
                  type="email"
                  required
                  placeholder="user@example.com"
                  value={grantEmail}
                  onChange={(e) => setGrantEmail(e.target.value)}
                  className="input !py-1.5 text-xs sm:col-span-2"
                />
                <input
                  type="number"
                  min={1}
                  step={50}
                  value={grantAmount}
                  onChange={(e) => setGrantAmount(Number(e.target.value) || 0)}
                  className="input !py-1.5 text-xs"
                />
                <select
                  value={grantPlan}
                  onChange={(e) => setGrantPlan(e.target.value as PlanId)}
                  className="input !py-1.5 text-xs"
                >
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="basic">Basic</option>
                  <option value="enterprise">Enterprise</option>
                </select>
                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-4">
                  <div className="flex gap-1.5">
                    {[100, 500, 600, 2000, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setGrantAmount(amt)}
                        className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:border-accent"
                      >
                        +{amt}
                      </button>
                    ))}
                  </div>
                  <button type="submit" className="btn-primary !py-1.5 text-xs">
                    Grant Credits to User
                  </button>
                </div>
              </form>
              {grantMsg && <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">{grantMsg}</p>}
              {wallets.length > 0 && (
                <div className="space-y-1 border-t border-white/10 pt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">User Credit Wallets</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {wallets.map((w) => (
                      <div key={w.key} className="flex items-center justify-between rounded-lg bg-navy-900/70 px-3 py-1.5 text-xs">
                        <span className="truncate text-slate-200">{w.key}</span>
                        <span className="font-semibold text-amber-300">{w.credits.toLocaleString()} ({w.plan})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="card space-y-3 p-6">
              <h2 className="text-base font-semibold text-white">Active Pricing Plans (Paystack)</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {PRICING_PLANS.map((plan) => (
                  <div key={plan.id} className="rounded-xl border border-white/10 bg-navy-900/60 p-3 text-xs">
                    <p className="font-bold text-white">{plan.name}</p>
                    <p className="text-emerald-300">{plan.credits.toLocaleString()} credits</p>
                    <p className="mt-1 text-slate-400">{plan.priceNgn === 0 ? 'Free' : `₦${plan.priceNgn.toLocaleString()}`}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Social & TTS Tab */}
        {activeTab === 'integrations' && (
          <Suspense fallback={<div className="grid h-40 place-items-center"><Loader2 className="animate-spin text-accent-soft" /></div>}>
            <AdminIntegrationsTab />
          </Suspense>
        )}

        {/* Infrastructure & Credentials Tab */}
        {activeTab === 'infra' && (
          <div className="space-y-6">
            <div className="card flex gap-3 border-amber-400/30 p-4 text-sm text-amber-100">
              <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold">Security Rule for Zero-Budget Browser Apps</p>
                <p className="mt-1 text-xs text-amber-100/80">
                  Never paste your Supabase <code>service_role</code> key here or anywhere in frontend code. Supabase updates take effect live in your browser immediately. Cloudflare API tokens are stored in <code>sessionStorage</code> only for this tab and never bundled into <code>VITE_*</code>.
                </p>
              </div>
            </div>

            {/* Supabase section */}
            <section className="card space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="text-accent-soft" size={20} />
                  <h2 className="text-lg font-semibold text-white">1. Supabase Credentials (Live + `.env.local`)</h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-200">
                  <Wifi size={12} className={sbConfig.configured ? 'text-accent-mint' : 'text-slate-400'} />
                  {sbConfig.configured ? `Live (${sbConfig.source})` : 'Not connected'}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="sb-url">VITE_SUPABASE_URL</label>
                  <input
                    id="sb-url"
                    className="input"
                    placeholder="https://xyzcompany.supabase.co"
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="sb-anon">VITE_SUPABASE_ANON_KEY (public anon key)</label>
                  <input
                    id="sb-anon"
                    className="input font-mono text-xs"
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    value={sbAnon}
                    onChange={(e) => setSbAnon(e.target.value)}
                  />
                </div>
              </div>

              {sbStatus && (
                <p role="status" className={`rounded-xl p-3 text-sm ${sbStatus.ok ? 'border border-emerald-400/25 bg-emerald-500/15 text-emerald-200' : 'border border-red-400/25 bg-red-500/15 text-red-200'}`}>
                  {sbStatus.msg}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-primary" onClick={testAndSaveSupabase} disabled={testingSb}>
                  <KeyRound size={16} />
                  {testingSb ? 'Connecting…' : 'Save & Connect Live'}
                </button>
                {sbConfig.source === 'localStorage' && (
                  <button type="button" className="btn-secondary hover:!bg-red-500/20" onClick={clearOverride}>
                    <Trash2 size={16} /> Clear Browser Override
                  </button>
                )}
              </div>
            </section>

            {/* Cloudflare Pages section */}
            <section className="card space-y-4 p-6">
              <div className="flex items-center gap-2">
                <Cloud className="text-accent-warm" size={20} />
                <h2 className="text-lg font-semibold text-white">2. Cloudflare Pages Credentials</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="cf-project">CLOUDFLARE_PAGES_PROJECT</label>
                  <input id="cf-project" className="input" value={cfProject} onChange={(e) => setCfProject(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="cf-url">Production Pages URL</label>
                  <input id="cf-url" className="input" value={cfUrl} onChange={(e) => setCfUrl(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="cf-acc">CLOUDFLARE_ACCOUNT_ID</label>
                  <input id="cf-acc" className="input font-mono text-xs" placeholder="32-character hex account ID" value={cfAccountId} onChange={(e) => setCfAccountId(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="cf-tok">CLOUDFLARE_API_TOKEN (Pages:Edit)</label>
                  <input id="cf-tok" type="password" className="input font-mono text-xs" placeholder="Token with Cloudflare Pages Edit" value={cfApiToken} onChange={(e) => setCfApiToken(e.target.value)} />
                </div>
              </div>

              {cfStatus && (
                <p role="status" className="rounded-xl border border-indigo-400/25 bg-indigo-500/15 p-3 text-sm text-indigo-100">
                  {cfStatus.msg}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-primary" onClick={saveCloudflareLive} disabled={testingCf}>
                  <Cloud size={16} /> {testingCf ? 'Checking Cloudflare…' : 'Save & Verify Cloudflare Config'}
                </button>
              </div>

              <div className="rounded-xl border border-white/15 bg-navy-950/75 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Live `.env.local`</span>
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => copyText(envLocalText, 'env')}>
                      {copied === 'env' ? <Check size={14} /> : <Copy size={14} />}
                      {copied === 'env' ? 'Copied' : 'Copy .env.local'}
                    </button>
                    <button type="button" className="btn-primary !px-2.5 !py-1 text-xs" onClick={downloadEnvLocal}>
                      <Download size={14} /> Download .env.local
                    </button>
                  </div>
                </div>
                <pre className="overflow-x-auto text-xs text-slate-300">{envLocalText}</pre>
              </div>

              <div className="rounded-xl border border-white/15 bg-navy-950/75 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Cloudflare Pages CLI Deploy Command</span>
                  <button type="button" className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => copyText(wranglerCmd, 'wrangler')}>
                    {copied === 'wrangler' ? <Check size={14} /> : <Copy size={14} />}
                    {copied === 'wrangler' ? 'Copied' : 'Copy Command'}
                  </button>
                </div>
                <pre className="overflow-x-auto text-xs text-slate-300">{wranglerCmd}</pre>
              </div>
            </section>

            {/* aaPanel File Storage section */}
            <section className="card space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="text-accent-mint" size={20} />
                  <h2 className="text-lg font-semibold text-white">3. aaPanel File Storage Server</h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-200">
                  <Wifi size={12} className={aaUrl.startsWith('http') ? 'text-accent-mint' : 'text-slate-400'} />
                  {aaUrl.startsWith('http') ? 'Configured' : 'Not configured'}
                </span>
              </div>

              <p className="text-xs text-slate-400">
                Store uploaded 3D models (GLB/GLTF), generated/uploaded voiceovers, SFX, thumbnails, and exported videos on your aaPanel VPS (`server/aapanel-storage.mjs`).
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="aa-url">VITE_AAPANEL_STORAGE_URL</label>
                  <input
                    id="aa-url"
                    className="input"
                    placeholder="https://storage.yourdomain.com"
                    value={aaUrl}
                    onChange={(e) => setAaUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="aa-token">AAPANEL_STORAGE_TOKEN (session only)</label>
                  <input
                    id="aa-token"
                    type="password"
                    className="input font-mono text-xs"
                    placeholder="Matching AAPANEL_STORAGE_TOKEN on your server"
                    value={aaToken}
                    onChange={(e) => setAaToken(e.target.value)}
                  />
                </div>
              </div>

              {aaStatus && (
                <p role="status" className={`rounded-xl p-3 text-sm ${aaStatus.ok ? 'border border-emerald-400/25 bg-emerald-500/15 text-emerald-200' : 'border border-red-400/25 bg-red-500/15 text-red-200'}`}>
                  {aaStatus.msg}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={testingAa}
                  onClick={async () => {
                    saveAaPanelConfig(aaUrl, aaToken);
                    if (!aaUrl.trim()) {
                      setAaStatus({ ok: true, msg: 'aaPanel Storage cleared.' });
                      return;
                    }
                    setTestingAa(true);
                    try {
                      const res = await testAaPanelHealth(aaUrl);
                      setAaStatus(res);
                    } catch (err) {
                      setAaStatus({ ok: false, msg: err instanceof Error ? err.message : 'Failed to reach aaPanel Storage server.' });
                    } finally {
                      setTestingAa(false);
                    }
                  }}
                  className="btn-primary"
                >
                  <HardDrive size={16} /> {testingAa ? 'Testing aaPanel…' : 'Test & Save aaPanel Storage'}
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
