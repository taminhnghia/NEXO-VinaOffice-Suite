#!/usr/bin/env node
/**
 * Executed inside `firebase emulators:exec --only firestore --project demo-nexo-ci`.
 * Verifies unauthenticated reads/writes are rejected (HTTP 403) on isolated emulator.
 */
import assert from 'node:assert/strict';

const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const projectId = process.env.GCLOUD_PROJECT || 'demo-nexo-ci';
const base = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`;

const readRes = await fetch(`${base}/tenants/tn_synth/companies/cmp_synth`);
assert.equal(readRes.status, 403, `Expected 403 for unauthenticated Firestore read, got ${readRes.status}`);

const writeRes = await fetch(`${base}/tenants/tn_synth/companies/cmp_synth`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ fields: { name: { stringValue: 'unauthorized' } } }),
});
assert.equal(writeRes.status, 403, `Expected 403 for unauthenticated Firestore write, got ${writeRes.status}`);

console.log(`[PASS] Firestore Emulator (${host}, project=${projectId}) blocked unauthenticated read & write (HTTP 403).`);
