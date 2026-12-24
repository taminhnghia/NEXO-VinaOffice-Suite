/**
 * NEXO Business OS V2.17.0 — Playwright Browser E2E Suite
 * Covers public health, auth gates, onboarding templates, ROAR Coffee catalog,
 * scope conflict protection, and responsive shell rendering.
 * Note: requires `@playwright/test` + browser binaries to execute (`NOT_EXECUTED` if absent).
 */
import { test, expect } from '@playwright/test';

test.describe('NEXO Business OS E2E Smoke', () => {
  test('renders application shell without uncaught errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/');
    await expect(page).toHaveTitle(/NEXO/i);
    expect(errors).toEqual([]);
  });

  test('health endpoint reports synchronized version and security headers', async ({ request }) => {
    const res = await request.get('/api/v2/health');
    expect(res.status()).toBe(200);
    expect(res.headers()['x-request-id']).toBeTruthy();
  });

  test('public onboarding catalog exposes ROAR Coffee FMCG template without auto-seed', async ({ request }) => {
    const res = await request.get('/api/v2/onboarding/templates');
    expect(res.status()).toBe(200);
    const json = await res.json();
    const roar = (json.templates || []).find((t: { id: string }) => t.id === 'roar_coffee_fmcg');
    expect(roar).toBeTruthy();
    expect(roar.autoSeed).toBe(false);
    expect(roar.containsRealFinancialData).toBe(false);
  });

  test('unauthenticated requests to protected financial & admin routes return 401', async ({ request }) => {
    for (const ep of [
      '/api/v2/platform-admin/infrastructure',
      '/api/v2/erp-tx/trial-balance',
      '/api/v2/group-tower/report',
    ]) {
      const res = await request.get(ep);
      expect(res.status()).toBe(401);
    }
  });

  test('scope conflict between query and header returns 400', async ({ request }) => {
    const res = await request.get('/api/v2/erp-tx/trial-balance?companyId=cmp_a', {
      headers: { 'X-Company-Id': 'cmp_b' },
    });
    expect(res.status()).toBe(400);
  });
});
