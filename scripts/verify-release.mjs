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

  const failed = results.filter((x) => !x).length;
  console.log(`\nSummary: ${results.length - failed}/${results.length} checks passed.`);
  process.exit(failed > 0 ? 1 : 0);
}

void run();
