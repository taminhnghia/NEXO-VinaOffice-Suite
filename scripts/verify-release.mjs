import fs from 'node:fs';
import path from 'node:path';

const baseUrl = (process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const versionJson = JSON.parse(fs.readFileSync(path.resolve('version.json'), 'utf8'));

async function check(label, fn) {
  try {
    const detail = await fn();
    console.log(`[PASS] ${label} — ${detail}`);
    return true;
  } catch (err) {
    console.error(`[FAIL] ${label} — ${err instanceof Error ? err.message : String(err)}`);
    return false;
  }
}

async function run() {
  const results = [];

  results.push(
    await check('API health & version sync', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.version !== versionJson.version || json.buildNumber !== versionJson.buildNumber) {
        throw new Error(`Expected v${versionJson.version} (#${versionJson.buildNumber}), got v${json.version} (#${json.buildNumber})`);
      }
      return `v${json.version} (#${json.buildNumber})`;
    })
  );

  for (const plt of ['windows', 'macos', 'ios-profile', 'electron-kit', 'mobile-kit']) {
    results.push(
      await check(`Installer gate /api/installers/${plt}`, async () => {
        const res = await fetch(`${baseUrl}/api/installers/${plt}`);
        if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
        return 'HTTP 403 locked';
      })
    );
  }

  for (const [method, ep] of [
    ['GET', '/api/installers/access/requests'],
    ['GET', '/api/installers/access/audit-logs'],
    ['GET', '/api/erp/pulse'],
    ['POST', '/api/erp/pulse/dispatch-digest'],
    ['POST', '/api/erp/payroll/post-gl'],
    ['GET', '/api/erp/payroll/locks'],
    ['GET', '/api/erp/intelligence/exceptions'],
    ['POST', '/api/erp/intelligence/exceptions/dispatch-alert'],
    ['GET', '/api/erp/intelligence/so-pipeline'],
    ['GET', '/api/erp/intelligence/po-three-way'],
    ['POST', '/api/erp/intelligence/po-three-way/test-id/resolve'],
    ['GET', '/api/erp/intelligence/gl-drilldown?account=131'],
    ['GET', '/api/erp/intelligence/trial-balance-check'],
  ]) {
    results.push(
      await check(`Auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('Manifest requiresApproval', async () => {
      const res = await fetch(`${baseUrl}/api/installers/manifest`);
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.requiresApproval || json.version !== versionJson.version) {
        throw new Error(`Unexpected manifest: requiresApproval=${json.requiresApproval}, version=${json.version}`);
      }
      return `requiresApproval=true, v${json.version}`;
    })
  );

  results.push(
    await check('V2.11 health & X-Request-Id header', async () => {
      const res = await fetch(`${baseUrl}/api/v2/health`);
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const reqId = res.headers.get('x-request-id');
      if (!reqId) throw new Error('Missing X-Request-Id header');
      const json = await res.json();
      if (!json.features?.multiCompanyApi || !json.features?.unifiedMasterData || !json.features?.saasEntitlements) {
        throw new Error('Missing V2.11 feature flags');
      }
      return `runtime=${json.runtime}, reqId=${reqId.slice(0, 12)}...`;
    })
  );

  for (const [method, ep] of [
    ['GET', '/api/v2/org/context'],
    ['POST', '/api/v2/tenants'],
    ['POST', '/api/v2/org/companies'],
    ['GET', '/api/v2/group-tower/report'],
    ['POST', '/api/v2/bridge/sanitize-context'],
    ['GET', '/api/v2/master-data'],
    ['POST', '/api/v2/master-data'],
    ['GET', '/api/v2/billing/entitlements'],
    ['POST', '/api/v2/billing/sandbox-intent'],
    ['POST', '/api/v2/ai/copilot'],
    ['GET', '/api/v2/ai/copilot/usage'],
  ]) {
    results.push(
      await check(`V2.11 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('V2.11 billing webhook rejects unconfigured/unsigned', async () => {
      const res = await fetch(`${baseUrl}/api/v2/webhooks/billing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'payment.succeeded' }),
      });
      if (res.status !== 400 && res.status !== 401 && res.status !== 503) {
        throw new Error(`Expected 400, 401, or 503, got ${res.status}`);
      }
      return `HTTP ${res.status} rejected`;
    })
  );

  for (const [method, ep] of [
    ['GET', '/api/v2/observability/status'],
    ['GET', '/api/v2/ai/copilot/approvals'],
    ['POST', '/api/v2/billing/refunds'],
    ['POST', '/api/v2/org/memberships/test-id/status'],
    ['POST', '/api/v2/tenants/tn_test/backup'],
  ]) {
    results.push(
      await check(`V2.12 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('V2.12 health exposes persistence & realtimeMode', async () => {
      const res = await fetch(`${baseUrl}/api/v2/health`);
      const json = await res.json();
      if (!json.persistence || !json.realtimeMode) {
        throw new Error('Missing persistence or realtimeMode fields');
      }
      return `persistence=${json.persistence}, realtime=${json.realtimeMode}`;
    })
  );

  for (const [method, ep] of [
    ['GET', '/api/v2/platform-admin/overview'],
    ['GET', '/api/v2/platform-admin/incidents'],
    ['POST', '/api/v2/platform-admin/break-glass'],
    ['GET', '/api/v2/erp-tx/trial-balance'],
    ['POST', '/api/v2/erp-tx/journals/post'],
    ['POST', '/api/v2/erp-tx/stock/mutate'],
    ['GET', '/api/v2/onboarding/status'],
  ]) {
    results.push(
      await check(`V2.13 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('V2.13 public onboarding templates & NEXO One catalog', async () => {
      const [onb, n1] = await Promise.all([
        fetch(`${baseUrl}/api/v2/onboarding/templates`),
        fetch(`${baseUrl}/api/v2/nexo-one/public/catalog`),
      ]);
      if (onb.status !== 200 || n1.status !== 200) throw new Error(`HTTP ${onb.status}/${n1.status}`);
      const onbJson = await onb.json();
      const n1Json = await n1.json();
      if ((onbJson.templates || []).length !== 7 || n1Json.payoutsEnabled !== false) {
        throw new Error('Unexpected templates count or payouts flag');
      }
      return `templates=7, nexoOnePayouts=false, class=${onb.headers.get('x-nexo-security-class')}`;
    })
  );

  results.push(
    await check('V2.13 NEXO One webhook rejects unsigned request', async () => {
      const res = await fetch(`${baseUrl}/api/v2/nexo-one/webhooks/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: 'lead.registered', partnerId: 'p1', idempotencyKey: 'k1' }),
      });
      if (![400, 401, 503].includes(res.status)) throw new Error(`Expected 400/401/503, got ${res.status}`);
      return `HTTP ${res.status} rejected`;
    })
  );

  results.push(
    await check('V2.13 scope conflict rejected with HTTP 400', async () => {
      const res = await fetch(`${baseUrl}/api/v2/erp-tx/trial-balance?companyId=cmp_a`, {
        headers: { 'X-Company-Id': 'cmp_b' },
      });
      if (res.status !== 400) throw new Error(`Expected 400 SCOPE_CONFLICT, got ${res.status}`);
      return 'HTTP 400 SCOPE_CONFLICT';
    })
  );

  for (const [method, ep] of [
    ['GET', '/api/v2/platform-admin/infrastructure'],
    ['POST', '/api/v2/platform-admin/infrastructure/test'],
    ['GET', '/api/v2/platform-admin/release-mode'],
    ['POST', '/api/v2/billing/manual-activation'],
  ]) {
    results.push(
      await check(`V2.14 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('V2.15 auth gate POST /api/v2/erp-tx/consolidation/report', async () => {
      const res = await fetch(`${baseUrl}/api/v2/erp-tx/consolidation/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodCode: '2026-12', companies: [], eliminations: [] }),
      });
      if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
      return 'HTTP 401 protected';
    })
  );

  results.push(
    await check('V2.18 ROAR Coffee import schema (10 sheets, no financial data)', async () => {
      const res = await fetch(`${baseUrl}/api/v2/onboarding/templates/roar_coffee_fmcg/import-schema`);
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.ok || json.containsFinancialData !== false || json.autoSeed !== false || (json.sheets || []).length !== 10) {
        throw new Error(`Unexpected ROAR Coffee import schema payload: sheets=${(json.sheets || []).length}`);
      }
      return `sheets=10, channels=${(json.channels || []).length}, containsFinancialData=false, autoSeed=false`;
    })
  );

  results.push(
    await check('V2.18 ROAR Coffee XLSX template download (empty schema workbook)', async () => {
      const res = await fetch(`${baseUrl}/api/v2/onboarding/templates/roar_coffee_fmcg/import-template.xlsx`);
      if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 500 || res.headers.get('x-nexo-contains-financial-data') !== 'false') {
        throw new Error('Invalid XLSX response or missing safety header');
      }
      return `bytes=${buf.byteLength}, X-Nexo-Contains-Financial-Data=false`;
    })
  );

  for (const [method, ep] of [
    ['GET', '/api/v2/erp-tx/reconciliation/check'],
    ['POST', '/api/v2/platform-admin/dr-verify'],
    ['GET', '/api/v2/vinaoffice/collaboration/status'],
    ['GET', '/api/v2/nexo-one/reconciliation/summary'],
    ['GET', '/api/v2/billing/commercial-readiness'],
    ['POST', '/api/v2/billing/support-ticket'],
    ['POST', '/api/v2/onboarding/templates/roar_coffee_fmcg/validate-import'],
    ['POST', '/api/v2/onboarding/templates/roar_coffee_fmcg/simulate-e2e'],
  ]) {
    results.push(
      await check(`V2.18 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  for (const [method, ep] of [
    ['GET', '/api/webhooks/config'],
    ['DELETE', '/api/inventory/test-id'],
    ['GET', '/api/payroll/runs'],
    ['GET', '/api/cashflow'],
    ['POST', '/api/bank/vietqr-webhook'],
    ['POST', '/api/webhooks/meta'],
    ['POST', '/api/webhooks/zalo-oa'],
    ['GET', '/api/v2/command-center/360'],
    ['POST', '/api/v2/onboarding/templates/roar_coffee_fmcg/aop-2027'],
    ['POST', '/api/v2/billing/account-closure-request'],
  ]) {
    results.push(
      await check(`V2.19 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  for (const [method, ep] of [
    ['GET', '/api/internal-requests'],
    ['POST', '/api/internal-requests'],
    ['GET', '/api/consignments'],
    ['POST', '/api/consignments'],
    ['GET', '/api/collaborators'],
    ['POST', '/api/collaborators'],
    ['POST', '/api/collaborators/test-id/orders'],
    ['GET', '/api/staff-advances'],
    ['POST', '/api/staff-advances'],
    ['POST', '/api/staff-advances/test-id/reconcile'],
    ['GET', '/api/expense-claims'],
    ['POST', '/api/expense-claims'],
    ['GET', '/api/v2/platform-admin/providers/status'],
    ['GET', '/api/v2/vinaoffice/storage-policy'],
    ['POST', '/api/v2/onboarding/templates/roar_coffee_fmcg/actual-vs-budget'],
  ]) {
    results.push(
      await check(`V2.20 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  for (const [method, ep] of [
    ['GET', '/api/v2/platform-admin/readiness-gates'],
    ['GET', '/api/v2/platform-admin/integrations-hub'],
    ['GET', '/api/v2/platform-admin/setup-guide.md'],
    ['POST', '/api/v2/billing/payos/sandbox-order'],
    ['POST', '/api/v2/partners/validate-referral'],
  ]) {
    results.push(
      await check(`V3.0 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  for (const [method, ep] of [
    ['GET', '/api/v2/workspace/preferences'],
    ['PUT', '/api/v2/workspace/preferences'],
  ]) {
    results.push(
      await check(`V3.1.0 auth gate ${method} ${ep}`, async () => {
        const res = await fetch(`${baseUrl}${ep}`, { method });
        if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
        return 'HTTP 401 protected';
      })
    );
  }

  results.push(
    await check('V3.0 PayOS webhook rejects unsigned/unconfigured request', async () => {
      const res = await fetch(`${baseUrl}/api/v2/billing/payos/verify-webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { amount: 1000, orderCode: 1 }, signature: '0'.repeat(64) }),
      });
      if (![401, 503].includes(res.status)) throw new Error(`Expected 401/503, got ${res.status}`);
      return `HTTP ${res.status} rejected`;
    })
  );

  const failed = results.filter((x) => !x).length;
  console.log(`\nSummary: ${results.length - failed}/${results.length} checks passed.`);
  process.exit(failed > 0 ? 1 : 0);
}

void run();
