#!/usr/bin/env node
/**
 * Synchronizes or bumps the unified NEXO ERP version across:
 *   - version.json
 *   - public/version.json
 *   - package.json
 *   - installers/desktop/package.json
 *   - installers/desktop/config.json
 *   - installers/mobile/package.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const readJson = (relPath) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf8'));

const writeJson = (relPath, data) => {
  const full = path.join(rootDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
};

function computeNextVersion(current, arg) {
  const clean = String(current || '2.7.0').replace(/^v/i, '').trim();
  const [maj = 2, min = 7, pat = 0] = clean.split('.').map((n) => Number.parseInt(n, 10) || 0);
  if (!arg || arg === 'sync') return `${maj}.${min}.${pat}`;
  if (arg === 'patch') return `${maj}.${min}.${pat + 1}`;
  if (arg === 'minor') return `${maj}.${min + 1}.0`;
  if (arg === 'major') return `${maj + 1}.0.0`;
  const explicit = String(arg).replace(/^v/i, '').trim();
  if (/^\d+\.\d+\.\d+$/.test(explicit)) return explicit;
  throw new Error(`Invalid version argument "${arg}". Expected patch | minor | major | X.Y.Z`);
}

const arg = process.argv[2] || 'sync';
const manifest = readJson('version.json');
const prevVersion = manifest.version;
const nextVersion = computeNextVersion(prevVersion, arg);
const today = new Date().toISOString().slice(0, 10);

manifest.version = nextVersion;
manifest.releaseDate = today;

if (process.env.NEXO_BUILD_NUMBER) {
  const incoming = Number.parseInt(process.env.NEXO_BUILD_NUMBER, 10) || 0;
  manifest.buildNumber = Math.max(Number(manifest.buildNumber) || 1, incoming);
} else if (nextVersion !== prevVersion) {
  manifest.buildNumber = (Number(manifest.buildNumber) || 270) + 1;
}
if (process.env.NEXO_CI_RUN_NUMBER) {
  manifest.ciRunNumber = Number.parseInt(process.env.NEXO_CI_RUN_NUMBER, 10) || 0;
}

if (process.env.NEXO_GITHUB_REPO) {
  manifest.githubRepo = process.env.NEXO_GITHUB_REPO.trim();
  manifest.releaseUrl = `https://github.com/${manifest.githubRepo}/releases/tag/v${nextVersion}`;
}
if (process.env.NEXO_COMMIT_SHA) {
  manifest.commitSha = process.env.NEXO_COMMIT_SHA.trim().slice(0, 40);
}
if (process.env.NEXO_APP_URL) {
  manifest.appUrl = process.env.NEXO_APP_URL.trim();
}

if (nextVersion !== prevVersion) {
  manifest.history = Array.isArray(manifest.history) ? manifest.history : [];
  const exists = manifest.history.some((h) => h.version === nextVersion);
  if (!exists) {
    manifest.history.unshift({
      version: nextVersion,
      date: today,
      title: process.env.NEXO_RELEASE_TITLE || `Phát hành tự động NEXO ERP v${nextVersion}`,
      highlights: [
        `Nâng cấp tự động từ phiên bản v${prevVersion} lên v${nextVersion}.`,
        'Đồng bộ bộ cài đặt Windows, macOS, Android, iOS và phiên bản Web Production.',
      ],
    });
    manifest.history = manifest.history.slice(0, 20);
  }
}

writeJson('version.json', manifest);
writeJson('public/version.json', manifest);

const rootPkg = readJson('package.json');
rootPkg.version = nextVersion;
writeJson('package.json', rootPkg);

const desktopPkgPath = 'installers/desktop/package.json';
if (fs.existsSync(path.join(rootDir, desktopPkgPath))) {
  const desktopPkg = readJson(desktopPkgPath);
  desktopPkg.version = nextVersion;
  writeJson(desktopPkgPath, desktopPkg);
}

const desktopCfgPath = 'installers/desktop/config.json';
if (fs.existsSync(path.join(rootDir, desktopCfgPath))) {
  const desktopCfg = readJson(desktopCfgPath);
  desktopCfg.version = nextVersion;
  if (manifest.appUrl) desktopCfg.appUrl = manifest.appUrl;
  if (manifest.githubRepo) desktopCfg.githubRepo = manifest.githubRepo;
  writeJson(desktopCfgPath, desktopCfg);
}

const mobilePkgPath = 'installers/mobile/package.json';
if (fs.existsSync(path.join(rootDir, mobilePkgPath))) {
  const mobilePkg = readJson(mobilePkgPath);
  mobilePkg.version = nextVersion;
  writeJson(mobilePkgPath, mobilePkg);
}

console.log(`[NEXO version sync] Synchronized all packages to v${nextVersion} (build #${manifest.buildNumber})`);
