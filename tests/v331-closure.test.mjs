import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateProductionPilotStorageGuard } from '../server/persistence/storageAdapter.ts';
import {
  inspectInfrastructureReadiness,
  evaluateV3AcceptanceGates,
} from '../server/platformAdmin/infrastructureStatus.ts';

const root = process.cwd();

test('V3.3.1 CI Recovery: bun.lock has no stale xlsx reference', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies?.xlsx, undefined);
  assert.equal(pkg.devDependencies?.xlsx, undefined);

  const lockContent = fs.readFileSync(path.join(root, 'bun.lock'), 'utf8');
  assert.equal(/"xlsx"\s*:/.test(lockContent), false, 'bun.lock must not reference removed xlsx package');
});

test('V3.3.1 Migration 004: transactional, composite tenant-scoped FKs, and schema_migrations ledger', () => {
  const upSql = fs.readFileSync(
    path.join(root, 'database/migrations/004_v330_enterprise_complete.sql'),
    'utf8'
  );
  const downSql = fs.readFileSync(
    path.join(root, 'database/migrations/004_v330_enterprise_complete_down.sql'),
    'utf8'
  );

  // Transactional safety
  assert.match(upSql, /\bBEGIN;/);
  assert.match(upSql, /\bCOMMIT;/);
  assert.match(downSql, /\bBEGIN;/);
  assert.match(downSql, /\bCOMMIT;/);

  // Tenant-scoped composite uniqueness and foreign keys
  assert.match(upSql, /UNIQUE\s*\(\s*tenant_id\s*,\s*id\s*\)/i);
  const compositeFkMatches = upSql.match(
    /FOREIGN KEY\s*\(\s*tenant_id\s*,\s*account_id\s*\)\s*REFERENCES\s+vinamail_accounts\s*\(\s*tenant_id\s*,\s*id\s*\)\s*ON DELETE CASCADE/gi
  );
  assert.equal(
    compositeFkMatches?.length,
    2,
    'Both vinamail_messages and vinamail_signatures must enforce composite tenant-scoped FK to vinamail_accounts'
  );

  // Reject empty tenant_id values
  assert.match(upSql, /CHECK\s*\(\s*btrim\(tenant_id\)\s*<>\s*''\s*\)/i);

  // Migration ledger registration & rollback cleanup
  assert.match(upSql, /INSERT INTO schema_migrations[\s\S]*'004_v330_enterprise_complete'/i);
  assert.match(downSql, /DELETE FROM schema_migrations[\s\S]*'004_v330_enterprise_complete'/i);
});

test('V3.3.1 Fail-closed storage guard blocks ephemeral storage in PRODUCTION/fail-closed but allows DEMO', () => {
  const ephemeralAdapter = {
    kind: 'ephemeral_tmp_warning',
    health: () => ({
      backend: 'ephemeral_tmp_warning',
      durable: false,
      distributedCas: false,
      kvConfigured: false,
    }),
  };

  // DEMO mode stays allowed so CI Playwright can run without remote DB
  const demoResult = evaluateProductionPilotStorageGuard(ephemeralAdapter, {
    NODE_ENV: 'production',
    NEXO_RELEASE_MODE: 'DEMO',
    NEXO_FAIL_CLOSED_STORAGE: 'false',
  });
  assert.equal(demoResult.ok, true);

  // PRODUCTION mode MUST block ephemeral storage
  const prodResult = evaluateProductionPilotStorageGuard(ephemeralAdapter, {
    NODE_ENV: 'production',
    NEXO_RELEASE_MODE: 'PRODUCTION',
  });
  assert.equal(prodResult.ok, false);
  assert.equal(prodResult.code, 'EPHEMERAL_STORAGE_BLOCKED');

  // Explicit fail-closed flag MUST block ephemeral storage
  const explicitResult = evaluateProductionPilotStorageGuard(ephemeralAdapter, {
    NEXO_RELEASE_MODE: 'PILOT',
    NEXO_FAIL_CLOSED_STORAGE: 'true',
  });
  assert.equal(explicitResult.ok, false);
  assert.equal(explicitResult.code, 'EPHEMERAL_STORAGE_BLOCKED');
});

test('V3.3.1 Infrastructure verificationMatrix covers all 12 domains honestly', async () => {
  const expectedDomains = [
    'postgresql',
    'redis',
    'authentication',
    'session_security',
    'storage',
    'backup_restore',
    'migration_history',
    'tenant_isolation',
    'email',
    'payment',
    'runtime_health',
    'deployment_version',
  ];

  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.secretNeverExposed, true);
  assert.ok(Array.isArray(infra.verificationMatrix));
  assert.equal(infra.verificationMatrix.length, 12);

  for (const domain of expectedDomains) {
    const entry = infra.verificationMatrix.find((d) => d.domain === domain);
    assert.ok(entry, `Missing domain in verificationMatrix: ${domain}`);
    assert.equal(typeof entry.configured, 'boolean');
    assert.equal(typeof entry.connected, 'boolean');
    assert.equal(typeof entry.readVerified, 'boolean');
    assert.equal(typeof entry.writeVerified, 'boolean');
    assert.equal(typeof entry.productionReady, 'boolean');
  }

  // Without live probes or remote DB, external services must NEVER report writeVerified/productionReady
  for (const extDomain of ['postgresql', 'redis', 'email', 'payment']) {
    const entry = infra.verificationMatrix.find((d) => d.domain === extDomain);
    assert.equal(entry.writeVerified, false, `${extDomain} must not fake writeVerified`);
    assert.equal(entry.productionReady, false, `${extDomain} must not fake productionReady`);
  }

  const gates = await evaluateV3AcceptanceGates({ liveProbe: false });
  assert.equal(gates.releaseTarget, 'V3.3.1-rc (Build #2010)');
  assert.equal(gates.commercialActivationAllowed, false);
  assert.equal(gates.releaseStatus, 'RELEASE_CANDIDATE_PILOT_ONLY');
});
