// Run from website-dock-station: node --test packaging/stamp-deployment.test.mjs
// Stamps copies of the packaging files in a temporary folder; the working tree is not touched.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const SOURCE = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function profile(overrides = {}) {
  return {
    format: 'orbs-deployment-profile/1', deployment_id: 'dep_testalpha01', site_id: 'alpha-site',
    origin: 'https://alpha.example', contract: 'orbs-website-host/1', orb_name: 'Alpha', website_name: 'Alpha Site',
    ...overrides,
  };
}

function stamp(t, document, ...args) {
  const root = mkdtempSync(join(tmpdir(), 'dock-stamp-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'frontend'));
  cpSync(join(SOURCE, 'packaging/stamp-deployment.mjs'), join(root, 'packaging/stamp-deployment.mjs'));
  cpSync(join(SOURCE, 'desktop/src-tauri/nsis/dock-shortcuts.nsh'), join(root, 'desktop/src-tauri/nsis/dock-shortcuts.nsh'));
  writeFileSync(join(root, 'profile.json'), JSON.stringify(document));
  const run = spawnSync(process.execPath, [join(root, 'packaging/stamp-deployment.mjs'), join(root, 'profile.json'), ...args.map((arg) => arg.replace('ROOT', root))], { encoding: 'utf8' });
  const overlayPath = join(root, 'desktop/src-tauri/tauri.deployment.conf.json');
  return {
    root, run,
    stamped: existsSync(overlayPath),
    overlay: () => JSON.parse(readFileSync(overlayPath, 'utf8')),
    hooks: () => readFileSync(join(root, 'desktop/src-tauri/nsis/dock-shortcuts.deployment.nsh'), 'utf8'),
    env: () => readFileSync(join(root, 'frontend/.env.deployment.local'), 'utf8'),
  };
}

test('the ORB name labels the shortcut, window and tray', (t) => {
  const result = stamp(t, profile(), '--development');
  assert.equal(result.run.status, 0, result.run.stderr);
  const overlay = result.overlay();
  assert.equal(overlay.plugins['dock-station'].label, 'Alpha');
  assert.equal(overlay.app.windows[0].title, 'Alpha - ORBS Website Dock Station');
  assert.match(result.hooks(), /!define DOCK_LABEL "Alpha"/);
});

test('--label wins over dock_label, which wins over orb_name', (t) => {
  const document = profile({ dock_label: 'From profile' });
  assert.equal(stamp(t, document, '--development').overlay().plugins['dock-station'].label, 'From profile');
  assert.equal(stamp(t, document, '--label', 'From option', '--development').overlay().plugins['dock-station'].label, 'From option');
});

test('websites whose ORBs share a name keep separate identities and install folders', (t) => {
  const one = stamp(t, profile(), '--development').overlay();
  const two = stamp(t, profile({ deployment_id: 'dep_testbravo02', site_id: 'bravo-site', website_name: 'Bravo Site' }), '--development').overlay();
  assert.notEqual(one.identifier, two.identifier);
  assert.notEqual(one.productName, two.productName);
});

test('names Windows cannot use are refused and nothing is written', (t) => {
  for (const label of ['a/b', 'a"b', 'a$b', 'con', 'ends.', ' ', 'x'.repeat(41)]) {
    const result = stamp(t, profile(), '--label', label, '--development');
    assert.equal(result.run.status, 1, `accepted "${label}"`);
    assert.equal(result.stamped, false);
  }
});

test('names containing # or $ survive the env file', (t) => {
  const line = stamp(t, profile({ website_name: 'Shop #1 $ale' }), '--development').env().split('\n').find((row) => row.startsWith('VITE_ORBS_DEPLOYMENT_PROFILE='));
  const value = line.slice(line.indexOf('=') + 1);
  assert.doesNotMatch(value, /[#$]/);
  assert.equal(JSON.parse(value).website_name, 'Shop #1 $ale');
});

test('a label never lets an unsigned or altered profile through', (t) => {
  assert.equal(stamp(t, profile(), '--label', 'Alpha').run.status, 1);
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const payload = Buffer.from(JSON.stringify(profile()));
  const envelope = { format: 'orbs-deployment-profile-envelope/1', payload: payload.toString('base64url'), signature: sign(null, payload, privateKey).toString('base64url') };
  const keyPath = join(mkdtempSync(join(tmpdir(), 'dock-key-')), 'public.pem');
  t.after(() => rmSync(dirname(keyPath), { recursive: true, force: true }));
  writeFileSync(keyPath, publicKey.export({ type: 'spki', format: 'pem' }));
  assert.equal(stamp(t, envelope, '--public-key', keyPath, '--label', 'Good').run.status, 0);
  const altered = { ...envelope, payload: Buffer.from(JSON.stringify(profile({ origin: 'https://other.example' }))).toString('base64url') };
  assert.equal(stamp(t, altered, '--public-key', keyPath).run.status, 1);
});

test('application code names no customer website', () => {
  const customer = /popsproof|popsmatter|\bpops\b|spruked\.com|spruked-website|orbsweaver\.com|['"]orb-weaver['"]/i;
  const found = [];
  const walk = (folder) => readdirSync(folder, { withFileTypes: true }).forEach((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(jsx?|rs|json|html|css|nsh)$/.test(entry.name) && customer.test(readFileSync(path, 'utf8'))) found.push(path);
  });
  walk(join(SOURCE, 'frontend/src'));
  walk(join(SOURCE, 'desktop/src-tauri/src'));
  for (const file of ['desktop/src-tauri/tauri.conf.json', 'desktop/src-tauri/nsis/dock-shortcuts.nsh', 'frontend/index.html']) {
    if (customer.test(readFileSync(join(SOURCE, file), 'utf8'))) found.push(file);
  }
  assert.deepEqual(found, []);
});
