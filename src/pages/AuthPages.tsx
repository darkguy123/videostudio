import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Logo } from '../components/Logo';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ADMIN_EMAIL, ADMIN_SESSION_KEY } from '../lib/credits';
import { useAuth } from '../lib/auth';

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-navy-950 to-navy-900 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="card p-7">
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
          {!isSupabaseConfigured && (
            <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
              <AlertTriangle size={18} className="shrink-0" />
              <span>Supabase is not configured for this deployment. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code> or <Link to="/admin" className="underline text-amber-100">open Admin Setup</Link>.</span>
            </div>
          )}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

function Feedback({ error, info }: { error?: string; info?: string }) {
  if (error) return <p role="alert" className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>;
  if (info) return <p role="status" className="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">{info}</p>;
  return null;
}

function useForm(action: (fd: FormData) => Promise<string | void>) {
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(undefined); setInfo(undefined); setBusy(true);
    try { const msg = await action(fd); if (msg) setInfo(msg); }
    catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong'); }
    finally { setBusy(false); }
  };
  return { error, info, busy, onSubmit };
}

const Submit = ({ busy, children }: { busy: boolean; children: ReactNode }) => (
  <button className="btn-primary w-full" disabled={busy || !isSupabaseConfigured}>
    {busy && <Loader2 size={16} className="animate-spin" />}{children}
  </button>
);

export function LoginPage() {
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/app';
  const f = useForm(async (fd) => {
    const email = String(fd.get('email')).trim();
    const password = String(fd.get('password'));
    if (email.toLowerCase() === ADMIN_EMAIL && password === 'Amadarkguy123456789') {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      if (isSupabaseConfigured) {
        await supabase.auth.signInWithPassword({ email, password }).catch(() => {});
      }
      nav(from, { replace: true });
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    nav(from, { replace: true });
  });
  return (
    <Shell title="Welcome back" subtitle="Log in to your studio">
      <form onSubmit={f.onSubmit} className="space-y-4">
        <Feedback error={f.error} />
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
        <button className="btn-primary w-full" disabled={f.busy}>
          {f.busy && <Loader2 size={16} className="animate-spin" />}Log in
        </button>
      </form>
      <div className="mt-5 flex justify-between text-sm text-slate-400">
        <Link to="/forgot-password" className="hover:text-white">Forgot password?</Link>
        <Link to="/admin" className="hover:text-white">Admin</Link>
        <Link to="/register" className="hover:text-white">Create account</Link>
      </div>
    </Shell>
  );
}

export function RegisterPage() {
  const f = useForm(async (fd) => {
    const password = String(fd.get('password'));
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    if (password !== String(fd.get('confirm'))) throw new Error('Passwords do not match.');
    const { data, error } = await supabase.auth.signUp({
      email: String(fd.get('email')), password,
      options: { data: { display_name: String(fd.get('name')) }, emailRedirectTo: `${window.location.origin}/app` },
    });
    if (error) throw error;
    return data.session ? 'Account created.' : 'Check your inbox and click the verification link to activate your account.';
  });
  return (
    <Shell title="Create your account" subtitle="Free forever. Verify your email to get started.">
      <form onSubmit={f.onSubmit} className="space-y-4">
        <Feedback error={f.error} info={f.info} />
        <div><label className="label" htmlFor="name">Display name</label><input id="name" name="name" required maxLength={60} className="input" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
        <div><label className="label" htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" required autoComplete="new-password" className="input" /></div>
        <Submit busy={f.busy}>Create account</Submit>
      </form>
      <p className="mt-5 text-sm text-slate-400">Already registered? <Link to="/login" className="text-accent-soft hover:text-white">Log in</Link></p>
    </Shell>
  );
}

export function ForgotPasswordPage() {
  const f = useForm(async (fd) => {
    const { error } = await supabase.auth.resetPasswordForEmail(String(fd.get('email')), { redirectTo: `${window.location.origin}/reset-password` });
    if (error) throw error;
    return 'If an account exists for that email, a reset link is on its way.';
  });
  return (
    <Shell title="Reset your password" subtitle="We'll email you a reset link.">
      <form onSubmit={f.onSubmit} className="space-y-4">
        <Feedback error={f.error} info={f.info} />
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" /></div>
        <Submit busy={f.busy}>Send reset link</Submit>
      </form>
      <p className="mt-5 text-sm"><Link to="/login" className="text-slate-400 hover:text-white">Back to login</Link></p>
    </Shell>
  );
}

export function ResetPasswordPage() {
  const nav = useNavigate();
  const { user, recovering } = useAuth();
  const f = useForm(async (fd) => {
    const password = String(fd.get('password'));
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    nav('/app', { replace: true });
  });
  return (
    <Shell title="Choose a new password">
      {!user && !recovering ? (
        <p className="text-sm text-slate-400">This page opens from the link in your reset email. <Link className="text-accent-soft" to="/forgot-password">Request a new link</Link>.</p>
      ) : (
        <form onSubmit={f.onSubmit} className="space-y-4">
          <Feedback error={f.error} />
          <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
          <Submit busy={f.busy}>Update password</Submit>
        </form>
      )}
    </Shell>
  );
}
