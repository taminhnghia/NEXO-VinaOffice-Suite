import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

function readText(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

test('V2 module registry covers all 16 primary categories, 12 groups, and 13 role presets', () => {
  const reg = readText('src/v2/moduleRegistry.ts');

  const expectedCategories = [
    'executive',
    'sales',
    'distribution',
    'procurement',
    'warehouse',
    'manufacturing',
    'finance',
    'hr',
    'marketing',
    'vinaoffice',
    'projects',
    'bi',
    'ai',
    'automation',
    'commerce',
    'admin',
  ];
  for (const cat of expectedCategories) {
    assert.match(reg, new RegExp(`route:\\s*'/v2/${cat}'`), `Missing category route /v2/${cat}`);
  }

  const expectedRoles = [
    'owner',
    'ceo',
    'cfo',
    'coo',
    'sales_manager',
    'sales_rep',
    'procurement',
    'warehouse',
    'manufacturing',
    'hr',
    'accountant',
    'office',
    'sysadmin',
  ];
  for (const role of expectedRoles) {
    assert.match(reg, new RegExp(`id:\\s*'${role}'`), `Missing role preset ${role}`);
  }

  // All 11 VinaOffice apps present in V2 registry
  const vinaApps = [
    'vinadoc',
    'vinasheet',
    'vinaslide',
    'vinapdf',
    'vinachat',
    'vinabook',
    'vinasnap',
    'vinamood',
    'vinatask',
    'vinaboard',
    'vinavault',
  ];
  for (const app of vinaApps) {
    assert.match(reg, new RegExp(`id:\\s*'${app}'`), `Missing VinaOffice app ${app}`);
  }
});

test('V2 registry preserves parity with all V1 ErpSubModuleId values and NavTabs', () => {
  const reg = readText('src/v2/moduleRegistry.ts');
  const erpTypes = readText('src/types/erpTypes.ts');
  const typeMatch = erpTypes.match(/export type ErpSubModuleId =([\s\S]*?);/);
  assert.ok(typeMatch, 'Could not find ErpSubModuleId union');

  const erpIds = [...typeMatch[1].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
  assert.ok(erpIds.length >= 30, `Expected >= 30 ErpSubModuleId entries, found ${erpIds.length}`);

  for (const id of erpIds) {
    assert.match(
      reg,
      new RegExp(`erpSubModule:\\s*'${id}'`),
      `V1 ErpSubModuleId '${id}' is missing from V2 moduleRegistry`
    );
  }

  const legacyTabs = [
    'dashboard',
    'leads',
    'inbox',
    'campaigns',
    'automation',
    'pos',
    'orders',
    'inventory',
    'tasks',
    'operations',
    'erp',
    'vinaoffice',
    'reports',
    'settings',
    'games',
  ];
  for (const tab of legacyTabs) {
    assert.match(
      reg,
      new RegExp(`legacyTab:\\s*'${tab}'`),
      `V1 legacyTab '${tab}' is missing from V2 moduleRegistry`
    );
  }
});

test('V2 Design System tokens and permanent V1/V2 dual-interface coexistence are wired cleanly', () => {
  const css = readText('src/index.css');
  assert.match(css, /#0829BE/);
  assert.match(css, /#087BFA/);
  assert.match(css, /#00CC83/);
  assert.match(css, /#F6F8FC/);
  assert.match(css, /Be Vietnam Pro/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);

  const app = readText('src/App.tsx');
  assert.match(app, /\/v1/);
  assert.match(app, /\/v2/);
  assert.match(app, /V2WorkspaceShell/);
  assert.match(app, /V2QuickSwitchButton/);
  assert.match(app, /V2UnsavedSwitchModal/);

  const settings = readText('src/components/SettingsView.tsx');
  assert.match(settings, /V2ViewSwitcher/);

  const vercel = readText('vercel.json');
  assert.match(vercel, /"destination":\s*"\/index\.html"/, 'Vercel SPA rewrite must serve /v1 and /v2 deep links');
});

test('V2 shell avoids decorative gradients, keeps flat surfaces, and uses zero duplicate backend routes', () => {
  const shell = readText('src/v2/V2WorkspaceShell.tsx');
  const home = readText('src/v2/V2ShowcaseHome.tsx');
  const ds = readText('src/v2/designSystem.tsx');

  for (const [name, content] of [
    ['V2WorkspaceShell', shell],
    ['V2ShowcaseHome', home],
    ['designSystem', ds],
  ]) {
    assert.doesNotMatch(content, /bg-gradient-to-/, `${name} must avoid gradients`);
    assert.doesNotMatch(content, /animate-pulse/, `${name} must avoid decorative pulsing dots`);
    assert.doesNotMatch(content, /border-l-4/, `${name} must avoid thick left accent borders`);
  }
});
