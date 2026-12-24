#!/usr/bin/env node
/**
 * Static security check for Firestore rules files (never touches production Firebase).
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const draftPath = path.resolve('docs/firestore.rules.v2.13.draft');
const prodPath = path.resolve('firestore.rules');

assert.ok(fs.existsSync(draftPath), 'Missing docs/firestore.rules.v2.13.draft');
assert.ok(fs.existsSync(prodPath), 'Missing firestore.rules');

const draft = fs.readFileSync(draftPath, 'utf8');
assert.ok(draft.includes("rules_version = '2'") || draft.includes('rules_version = "2"'), 'Expected rules_version = 2');
assert.equal(/allow\s+read\s*,\s*write\s*:\s*if\s+true\s*;/.test(draft), false, 'Draft rules must NEVER allow open read/write');
assert.equal(/allow\s+write\s*:\s*if\s+true\s*;/.test(draft), false, 'Draft rules must NEVER allow open write');
assert.ok(draft.includes('request.auth'), 'Draft rules must reference request.auth');

console.log('[PASS] Firestore draft security rules passed static safety verification.');
