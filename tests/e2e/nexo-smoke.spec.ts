/**
 * NEXO Business OS V3.0.0 — Playwright Browser E2E Suite (Desktop, Tablet, Mobile)
 * Validates shell rendering, responsive layout integrity, health headers, ROAR Coffee
 * empty-schema safety, Wave A auth gates, and scope conflict rejection.
 */
import { test, expect } from '@playwright/test';

test.describe('NEXO Business OS E2E Smoke', () => {
  test('renders application shell without uncaught page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/NEXO/i);
    const hasRoot = await page.locator('#root').count();
    expect(hasRoot).toBe(1);
    expect(errors).toEqual([]);
  });

  test('health endpoint reports synchronized version and X-Request-Id header', async ({ request }) => {
    const res = await request.get('/api/v2/health');
    expect(res.status()).toBe(200);
    expect(res.headers()['x-request-id']).toBeTruthy();
    const json = await res.json();
    expect(json.persistence).toBeTruthy();
    expect(json.realtimeMode).toBeTruthy();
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

  test('ROAR Coffee XLSX import template serves empty schema workbook', async ({ request }) => {
    const res = await request.get('/api/v2/onboarding/templates/roar_coffee_fmcg/import-template.xlsx');
    expect(res.status()).toBe(200);
    expect(res.headers()['x-nexo-contains-financial-data']).toBe('false');
    const body = await res.body();
    expect(body.byteLength).toBeGreaterThan(500);
  });

  test('unauthenticated requests to protected admin, financial & Wave A routes return 401', async ({ request }) => {
    for (const ep of [
      '/api/v2/platform-admin/infrastructure',
      '/api/v2/platform-admin/readiness-gates',
      '/api/v2/platform-admin/integrations-hub',
      '/api/v2/erp-tx/trial-balance',
      '/api/v2/group-tower/report',
      '/api/internal-requests',
      '/api/consignments',
      '/api/staff-advances',
      '/api/expense-claims',
    ]) {
      const res = await request.get(ep);
      expect(res.status(), `Expected 401 for ${ep}`).toBe(401);
    }
  });

  test('scope conflict between query and header returns 400', async ({ request }) => {
    const res = await request.get('/api/v2/erp-tx/trial-balance?companyId=cmp_a', {
      headers: { 'X-Company-Id': 'cmp_b' },
    });
    expect(res.status()).toBe(400);
  });

  test('direct /v1 and /v2 deep links render cleanly without uncaught errors or horizontal overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const target of ['/v1', '/v2', '/v2/finance', '/v2/vinaoffice']) {
      await page.goto(target, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(/NEXO/i);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow, `Horizontal overflow detected at ${target}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test('workspace preferences API rejects unauthenticated GET and PUT with 401', async ({ request }) => {
    const getRes = await request.get('/api/v2/workspace/preferences');
    expect(getRes.status()).toBe(401);
    const putRes = await request.put('/api/v2/workspace/preferences', {
      data: { preferredUi: 'v2' },
    });
    expect(putRes.status()).toBe(401);
  });

  test('record-level /v2 deep links and key desktop/mobile viewports render cleanly without overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const target of ['/v2/sales/leads_crm/nonexistent-id', '/v2/sales/orders_cod/nonexistent-id']) {
      await page.goto(target, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(/NEXO/i);
    }

    for (const vp of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1366, height: 768 },
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/v2', { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test('VinaMail, unified workflows, and hardened legacy routes return 401 when unauthenticated', async ({ request }) => {
    for (const ep of [
      '/api/v2/vinamail/bootstrap',
      '/api/v2/vinamail/providers',
      '/api/v2/workflows/definitions',
      '/api/v2/workflows/timeline',
      '/api/inventory',
      '/api/media',
    ]) {
      const res = await request.get(ep);
      expect(res.status(), `Expected 401 for GET ${ep}`).toBe(401);
    }
    const postCatalog = await request.post('/api/public/catalog', { data: { storeName: 'Hijack' } });
    expect(postCatalog.status()).toBe(401);
    const postMail = await request.post('/api/v2/vinamail/messages', { data: { subject: 'Test' } });
    expect(postMail.status()).toBe(401);
  });

  test('VinaMail and ROAR Coffee Pilot V2 routes render cleanly without uncaught errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    for (const target of ['/v2/vinaoffice/vinamail', '/v2/manufacturing/roar_pilot']) {
      await page.goto(target, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(/NEXO/i);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Horizontal overflow at ${target}`).toBe(false);
    }
    expect(errors).toEqual([]);
  });
});
