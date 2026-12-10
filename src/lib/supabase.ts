import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const LS_URL_KEY = 'ces_supabase_url';
const LS_ANON_KEY = 'ces_supabase_anon_key';

export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const lsUrl = typeof window !== 'undefined' ? window.localStorage.getItem(LS_URL_KEY) ?? undefined : undefined;
  const lsAnon = typeof window !== 'undefined' ? window.localStorage.getItem(LS_ANON_KEY) ?? undefined : undefined;

  const url = (envUrl && !envUrl.includes('YOUR-PROJECT') ? envUrl : lsUrl) ?? '';
  const anonKey = (envAnon && !envAnon.includes('YOUR-ANON') ? envAnon : lsAnon) ?? '';
  const source: 'env' | 'localStorage' | 'none' =
    envUrl && !envUrl.includes('YOUR-PROJECT') && envAnon && !envAnon.includes('YOUR-ANON')
      ? 'env'
      : lsUrl && lsAnon
        ? 'localStorage'
        : 'none';

  return { url, anonKey, source, configured: Boolean(url && anonKey) };
}

function buildClient(cfg = getSupabaseConfig()): SupabaseClient {
  return createClient(
    cfg.configured ? cfg.url : 'https://placeholder.invalid',
    cfg.configured ? cfg.anonKey : 'placeholder',
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
  );
}

let currentConfig = getSupabaseConfig();
let currentClient: SupabaseClient = buildClient(currentConfig);
const listeners = new Set<() => void>();

/** True when real (non-placeholder) credentials are configured via env or Admin local override. */
export let isSupabaseConfigured = currentConfig.configured;

export function onSupabaseConfigChange(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function saveSupabaseOverride(url: string, anonKey: string) {
  if (typeof window !== 'undefined') {
    const cleanUrl = url.trim();
    const cleanKey = anonKey.trim();
    if (cleanUrl && cleanKey) {
      window.localStorage.setItem(LS_URL_KEY, cleanUrl);
      window.localStorage.setItem(LS_ANON_KEY, cleanKey);
    } else {
      window.localStorage.removeItem(LS_URL_KEY);
      window.localStorage.removeItem(LS_ANON_KEY);
    }
  }
  currentConfig = getSupabaseConfig();
  isSupabaseConfigured = currentConfig.configured;
  currentClient = buildClient(currentConfig);
  listeners.forEach((cb) => cb());
}

// Proxy forwards every call to the active SupabaseClient so live credential updates take effect immediately.
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const val = Reflect.get(currentClient, prop, currentClient);
    return typeof val === 'function' ? val.bind(currentClient) : val;
  },
});
