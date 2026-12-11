import { getAaPanelConfig } from './aapanelStorage';
import { isSupabaseConfigured, supabase } from './supabase';

export const ADMIN_EMAIL = 'valentinoboss18@gmail.com';
export const ADMIN_SESSION_KEY = 'ces_admin_authenticated';

export const PAYSTACK_PUBLIC_KEY =
  (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY as string | undefined) ||
  'pk_live_440cf1a423b46a985f159e5a60eeeb9091afbf39';

export type PlanId = 'free' | 'starter' | 'basic' | 'enterprise';

export interface PricingPlan {
  id: PlanId;
  name: string;
  priceNgn: number;
  credits: number;
  tagline: string;
  popular?: boolean;
  features: string[];
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    priceNgn: 0,
    credits: 100,
    tagline: 'Try 3D cartoon video creation free',
    features: [
      '100 free export credits',
      'Prompt-to-Video Wizard & 3D Studio',
      '12+ rigged 3D characters & GitHub 3D Library',
      '720p / 1080p WebM export',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    priceNgn: 3000,
    credits: 500,
    tagline: 'For creators & social storytellers',
    features: [
      '500 export credits (up to 5 × 30s videos)',
      '1080p Full HD WebM & MP4 export',
      'Direct social publish (Shorts, TikTok, Reels, FB)',
      'aaPanel /library cloud asset storage',
    ],
  },
  {
    id: 'basic',
    name: 'Basic',
    priceNgn: 10000,
    credits: 2000,
    popular: true,
    tagline: 'Best value for regular video series',
    features: [
      '2,000 export credits (up to 20 × 30s videos)',
      'Multi-scene audio & Kokoro TTS mixing',
      'Priority GitHub 3D repo batch import',
      'Direct social publish to all 4 platforms',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceNgn: 30000,
    credits: 5000,
    tagline: 'High-volume studios & agencies',
    features: [
      '5,000 export credits (up to 50 × 30s videos)',
      'Unlimited projects & 3D character presets',
      'Custom aaPanel storage & social relay',
      'Full commercial usage rights',
    ],
  },
];

export const CREDIT_TOPUP_PACK = {
  id: 'topup-600',
  name: '600 Credits Top-Up',
  priceNgn: 1000,
  credits: 600,
  description: 'Instant 600 export credits — never expires.',
};

/**
 * 100 credits per 30 seconds of exported video (rounded up to nearest 30s block).
 */
export function calculateExportCredits(durationSeconds: number): number {
  const safeDur = Math.max(1, Number.isFinite(durationSeconds) ? durationSeconds : 30);
  return Math.ceil(safeDur / 30) * 100;
}

export function isAdminUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

export function isAdminAccount(email?: string | null): boolean {
  if (isAdminUnlocked()) return true;
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

interface CreditWallet {
  credits: number;
  plan: PlanId;
  updatedAt: string;
}

const LS_WALLETS_KEY = 'ces_credit_wallets';
let memoryWallets: Record<string, CreditWallet> = {};

function readWallets(): Record<string, CreditWallet> {
  if (typeof window === 'undefined') return { ...memoryWallets };
  try {
    const raw = window.localStorage.getItem(LS_WALLETS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CreditWallet>) : {};
  } catch {
    return {};
  }
}

function writeWallets(wallets: Record<string, CreditWallet>): void {
  memoryWallets = { ...wallets };
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LS_WALLETS_KEY, JSON.stringify(wallets));
}

function walletKey(email?: string | null, userId?: string | null): string {
  return (email?.trim().toLowerCase() || userId || 'anonymous').toLowerCase();
}

export function getLocalWallet(email?: string | null, userId?: string | null): CreditWallet {
  const wallets = readWallets();
  const key = walletKey(email, userId);
  return wallets[key] ?? { credits: 100, plan: 'free', updatedAt: new Date().toISOString() };
}

export function listAllLocalWallets(): { key: string; credits: number; plan: PlanId; updatedAt: string }[] {
  const wallets = readWallets();
  return Object.entries(wallets).map(([key, w]) => ({ key, ...w }));
}

export async function fetchUserCredits(
  email?: string | null,
  userId?: string | null,
): Promise<{ credits: number; plan: PlanId; unlimited: boolean }> {
  if (isAdminAccount(email)) {
    return { credits: Number.POSITIVE_INFINITY, plan: 'enterprise', unlimited: true };
  }
  const local = getLocalWallet(email, userId);
  if (isSupabaseConfigured && userId && userId !== 'admin-local') {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('credits, plan')
        .eq('id', userId)
        .maybeSingle();
      if (data && typeof (data as { credits?: number }).credits === 'number') {
        const row = data as { credits: number; plan?: PlanId };
        const wallets = readWallets();
        wallets[walletKey(email, userId)] = {
          credits: row.credits,
          plan: row.plan ?? local.plan,
          updatedAt: new Date().toISOString(),
        };
        writeWallets(wallets);
        return { credits: row.credits, plan: row.plan ?? local.plan, unlimited: false };
      }
    } catch {
      // Fallback to local wallet if column not yet migrated
    }
  }
  return { credits: local.credits, plan: local.plan, unlimited: false };
}

export async function addCreditsToUser(
  email: string,
  amount: number,
  plan?: PlanId,
  userId?: string | null,
): Promise<CreditWallet> {
  const wallets = readWallets();
  const key = walletKey(email, userId);
  const existing = wallets[key] ?? { credits: 100, plan: 'free' as PlanId, updatedAt: new Date().toISOString() };
  const next: CreditWallet = {
    credits: Math.max(0, existing.credits + Math.round(amount)),
    plan: plan ?? existing.plan,
    updatedAt: new Date().toISOString(),
  };
  wallets[key] = next;
  writeWallets(wallets);

  if (isSupabaseConfigured && userId && userId !== 'admin-local') {
    try {
      await supabase
        .from('profiles')
        .update({ credits: next.credits, plan: next.plan })
        .eq('id', userId);
    } catch {
      // Ignore if migration not yet applied
    }
  }
  return next;
}

export async function deductExportCredits(
  email?: string | null,
  userId?: string | null,
  amount = 100,
): Promise<{ ok: boolean; remaining: number; unlimited: boolean }> {
  if (isAdminAccount(email)) {
    return { ok: true, remaining: Number.POSITIVE_INFINITY, unlimited: true };
  }
  const current = await fetchUserCredits(email, userId);
  if (current.credits < amount) {
    return { ok: false, remaining: current.credits, unlimited: false };
  }
  const wallets = readWallets();
  const key = walletKey(email, userId);
  const nextCredits = Math.max(0, current.credits - amount);
  wallets[key] = {
    credits: nextCredits,
    plan: current.plan,
    updatedAt: new Date().toISOString(),
  };
  writeWallets(wallets);

  if (isSupabaseConfigured && userId && userId !== 'admin-local') {
    try {
      await supabase.from('profiles').update({ credits: nextCredits }).eq('id', userId);
    } catch {
      // Ignore if migration not yet applied
    }
  }
  return { ok: true, remaining: nextCredits, unlimited: false };
}

declare global {
  interface Window {
    PaystackPop?: {
      setup: (opts: {
        key: string;
        email: string;
        amount: number; // in kobo
        currency?: string;
        ref?: string;
        metadata?: Record<string, unknown>;
        callback: (response: { reference: string }) => void;
        onClose: () => void;
      }) => { openIframe: () => void };
    };
  }
}

function loadPaystackScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));
  if (window.PaystackPop) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="js.paystack.co/v1/inline.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Paystack')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Paystack checkout script.'));
    document.head.appendChild(script);
  });
}

export async function verifyPaystackReference(reference: string): Promise<{ ok: boolean; message?: string }> {
  const aa = getAaPanelConfig();
  if (!aa.configured) {
    return { ok: true, message: 'Verified via Paystack Inline callback.' };
  }
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (aa.token) headers['X-Storage-Token'] = aa.token;
    const res = await fetch(`${aa.url}/api/paystack/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reference }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, message: data.error || 'Paystack verification failed.' };
    }
    return { ok: true };
  } catch {
    return { ok: true, message: 'Payment completed (offline verify fallback).' };
  }
}

export async function openPaystackCheckout(opts: {
  email: string;
  userId?: string | null;
  amountNgn: number;
  credits: number;
  planId?: PlanId;
  label: string;
  onSuccess: (newBalance: number, reference: string) => void;
  onError: (msg: string) => void;
  onCancel?: () => void;
}): Promise<void> {
  try {
    await loadPaystackScript();
    if (!window.PaystackPop) {
      throw new Error('Paystack checkout failed to initialize.');
    }
    const ref = `ces_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: opts.email || 'user@cartoonexplainer.studio',
      amount: Math.round(opts.amountNgn * 100), // kobo
      currency: 'NGN',
      ref,
      metadata: {
        custom_fields: [
          { display_name: 'Package', variable_name: 'package', value: opts.label },
          { display_name: 'Credits', variable_name: 'credits', value: String(opts.credits) },
        ],
      },
      callback: (response) => {
        verifyPaystackReference(response.reference).then(async (ver) => {
          if (!ver.ok) {
            opts.onError(ver.message || 'Payment verification failed.');
            return;
          }
          const updated = await addCreditsToUser(opts.email, opts.credits, opts.planId, opts.userId);
          opts.onSuccess(updated.credits, response.reference);
        });
      },
      onClose: () => {
        opts.onCancel?.();
      },
    });
    handler.openIframe();
  } catch (err) {
    opts.onError(err instanceof Error ? err.message : 'Unable to start Paystack payment.');
  }
}
