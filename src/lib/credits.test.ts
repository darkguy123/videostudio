import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {},
}));

import {
  addCreditsToUser,
  ADMIN_EMAIL,
  calculateExportCredits,
  CREDIT_TOPUP_PACK,
  deductExportCredits,
  fetchUserCredits,
  isAdminAccount,
  PRICING_PLANS,
} from './credits';

describe('credits & pricing', () => {
  it('defines Free, Starter, Basic, Enterprise plans and N1000 600-credit pack', () => {
    expect(PRICING_PLANS.map((p) => [p.id, p.priceNgn, p.credits])).toEqual([
      ['free', 0, 100],
      ['starter', 3000, 500],
      ['basic', 10000, 2000],
      ['enterprise', 30000, 5000],
    ]);
    expect(CREDIT_TOPUP_PACK.priceNgn).toBe(1000);
    expect(CREDIT_TOPUP_PACK.credits).toBe(600);
  });

  it('charges 100 credits per 30s of exported video', () => {
    expect(calculateExportCredits(10)).toBe(100);
    expect(calculateExportCredits(30)).toBe(100);
    expect(calculateExportCredits(31)).toBe(200);
    expect(calculateExportCredits(60)).toBe(200);
  });

  it('grants unlimited credits to valentinoboss18@gmail.com admin account', async () => {
    expect(isAdminAccount(ADMIN_EMAIL)).toBe(true);
    const info = await fetchUserCredits(ADMIN_EMAIL, 'admin-1');
    expect(info.unlimited).toBe(true);
    expect(info.credits).toBe(Number.POSITIVE_INFINITY);

    const res = await deductExportCredits(ADMIN_EMAIL, 'admin-1', 500);
    expect(res.ok).toBe(true);
    expect(res.unlimited).toBe(true);
  });

  it('allows admin to grant credits and deducts on export for standard users', async () => {
    const email = `creator-${Date.now()}@example.com`;
    const initial = await fetchUserCredits(email, 'u1');
    expect(initial.credits).toBe(100);

    await addCreditsToUser(email, 500, 'starter');
    const afterGrant = await fetchUserCredits(email, 'u1');
    expect(afterGrant.credits).toBe(600);
    expect(afterGrant.plan).toBe('starter');

    const ded = await deductExportCredits(email, 'u1', 100);
    expect(ded.ok).toBe(true);
    expect(ded.remaining).toBe(500);
  });
});
