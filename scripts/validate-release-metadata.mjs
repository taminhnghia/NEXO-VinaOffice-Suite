#!/usr/bin/env node
/**
 * Deterministic release metadata validator (replaces fragile inline YAML `node -e` checks).
 * Validates version parity and buildNumber integrity across all NEXO manifests.
 */
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const MIN_EXPECTED_BUILD = 350;

function readJson(relPath) {
  const full = path.join(rootDir, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required metadata file: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

export function validateReleaseMetadata(opts = {}) {
  const minBuild = opts.minBuild ?? MIN_EXPECTED_BUILD;
  const errors = [];

  const pkg = readJson('package.json');
  const ver = readJson('version.json');
  const pubVer = readJson('public/version.json');
  const deskPkg = readJson('installers/desktop/package.json');
  const deskCfg = readJson('installers/desktop/config.json');
  const mobPkg = readJson('installers/mobile/package.json');

  const expected = String(ver.version || '').trim();
  if (!SEMVER_RE.test(expected)) {
    errors.push(`version.json version "${expected}" is not valid semver X.Y.Z`);
  }

  const sources = [
    ['package.json', pkg.version],
    ['public/version.json', pubVer.version],
    ['installers/desktop/package.json', deskPkg.version],
    ['installers/desktop/config.json', deskCfg.version],
    ['installers/mobile/package.json', mobPkg.version],
  ];

  for (const [file, val] of sources) {
    if (String(val || '').trim() !== expected) {
      errors.push(`Version mismatch in ${file}: expected "${expected}", found "${val}"`);
    }
  }

  const buildNum = Number(ver.buildNumber);
  if (!Number.isInteger(buildNum) || buildNum < minBuild) {
    errors.push(
      `version.json buildNumber (${ver.buildNumber}) must be an integer >= ${minBuild} (guard against CI run_number overwrite)`
    );
  }
  if (Number(pubVer.buildNumber) !== buildNum) {
    errors.push(
      `public/version.json buildNumber (${pubVer.buildNumber}) does not match version.json (${buildNum})`
    );
  }
  if (!deskCfg.appUrl || !String(deskCfg.appUrl).startsWith('https://')) {
    errors.push(`installers/desktop/config.json appUrl must start with https://`);
  }

  return {
    ok: errors.length === 0,
    version: expected,
    buildNumber: buildNum,
    ciRunNumber: ver.ciRunNumber ?? null,
    checkedFiles: ['package.json', 'version.json', 'public/version.json', 'installers/desktop/package.json', 'installers/desktop/config.json', 'installers/mobile/package.json'],
    errors,
  };
}

// Run directly from CLI
const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isCli) {
  const result = validateReleaseMetadata();
  if (!result.ok) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }
  console.log(
    `[PASS] Release metadata aligned: v${result.version} (build ${result.buildNumber}) across ${result.checkedFiles.length} files.`
  );
}
