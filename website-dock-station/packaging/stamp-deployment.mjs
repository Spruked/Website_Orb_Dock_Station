#!/usr/bin/env node
// Stamp one website deployment into this Dock Station source before building its installer.
//
// Orb Weaver runs this during manufacturing. It never changes application code. It writes:
//   frontend/.env.deployment.local              VITE_ORBS_DEPLOYMENT_PROFILE for the build
//   desktop/src-tauri/tauri.deployment.conf.json Tauri config overlay: application identity,
//                                               product and window name, and a content
//                                               security policy that allows only this website
// The frontend reads it with `vite build --mode deployment` (npm run build:deployment), which
// the overlay sets as Tauri's beforeBuildCommand. Then build with:
//   npx tauri build --config tauri.deployment.conf.json   (from desktop/src-tauri)
//
// Usage: node packaging/stamp-deployment.mjs <dock-deployment-profile.json> [--public-key <pem>] [--development]
//
// Orb Weaver ships the profile as a signed envelope (orbs-deployment-profile-envelope/1). With
// --public-key the signature is verified before anything is written; a shipped build should
// always pass the Pro Prime verification key.

import { createPublicKey, verify } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const development = args.includes('--development');
const keyIndex = args.indexOf('--public-key');
const publicKeyPath = keyIndex >= 0 ? args[keyIndex + 1] : null;
const keyValueIndex = keyIndex >= 0 ? keyIndex + 1 : -1;
const profilePath = args.find((arg, index) => !arg.startsWith('--') && index !== keyValueIndex);
if (!profilePath) {
  console.error('Usage: node packaging/stamp-deployment.mjs <dock-deployment-profile.json> [--public-key <pem>] [--development]');
  process.exit(2);
}

const document = JSON.parse(readFileSync(profilePath, 'utf8'));
const fail = (message) => { console.error(`Deployment profile rejected: ${message}`); process.exit(1); };
let profile = document;
if (document.format === 'orbs-deployment-profile-envelope/1') {
  const payload = Buffer.from(document.payload, 'base64url');
  if (publicKeyPath) {
    const key = createPublicKey(readFileSync(publicKeyPath));
    if (!verify(null, payload, key, Buffer.from(document.signature, 'base64url'))) fail('signature does not verify with the given public key');
  } else if (!development) {
    fail('a shipped build must verify the profile signature: pass --public-key <orbs-license-public-key.pem>');
  }
  profile = JSON.parse(payload.toString('utf8'));
} else if (!development) {
  fail('a shipped build needs the signed envelope from Orb Weaver, not a bare profile');
}

if (profile.format !== 'orbs-deployment-profile/1') fail('format must be orbs-deployment-profile/1');
for (const key of ['deployment_id', 'site_id', 'origin', 'contract', 'orb_name', 'website_name']) {
  if (!profile[key]) fail(`${key} is required`);
}
if (!/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(profile.site_id)) fail('site_id must be lowercase letters, digits or hyphens');
if (!/^dep_[a-z0-9]{8,40}$/.test(profile.deployment_id)) fail('deployment_id must look like dep_<letters and digits>');
let origin;
try { origin = new URL(profile.origin); } catch { fail('origin is not a URL'); }
if (origin.protocol !== 'https:' && !development) fail('origin must be https for a shipped installation');
const allowed = [...new Set([origin.origin, ...(profile.allowed_origins || [])].map((value) => new URL(value).origin))];
if (profile.asset_origin) allowed.push(new URL(profile.asset_origin).origin);
const sources = [...new Set(allowed)].join(' ');

const identifier = `com.spruked.orbs.websitedockstation.${profile.deployment_id.replace(/[^a-z0-9]/g, '')}`;
const productName = `ORBS Website Dock Station - ${profile.orb_name}`;
const csp = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  `img-src 'self' data: blob: ${sources}`, `media-src 'self' blob: ${sources}`,
  `connect-src ipc: http://ipc.localhost ${sources}`, "object-src 'none'", "base-uri 'self'",
].join('; ');

const overlay = {
  productName,
  identifier,
  build: { beforeBuildCommand: 'npm --prefix ../frontend run build:deployment' },
  app: {
    windows: [{ label: 'station', title: `${productName} · ${profile.website_name}`, width: 1400, height: 900, minWidth: 900, minHeight: 650 }],
    security: { csp },
  },
  bundle: { shortDescription: productName },
};

const stamped = {
  format: profile.format,
  deployment_id: profile.deployment_id,
  site_id: profile.site_id,
  origin: origin.origin,
  asset_origin: profile.asset_origin ? new URL(profile.asset_origin).origin : origin.origin,
  orb_name: profile.orb_name,
  website_name: profile.website_name,
  contract: profile.contract,
};

const env = [
  '# Written by packaging/stamp-deployment.mjs. Do not edit; do not commit.',
  `VITE_ORBS_DEPLOYMENT_PROFILE=${JSON.stringify(stamped)}`,
  development ? 'VITE_ORBS_DEVELOPMENT=1' : '',
].filter(Boolean).join('\n') + '\n';

writeFileSync(resolve(ROOT, 'frontend/.env.deployment.local'), env);
writeFileSync(resolve(ROOT, 'desktop/src-tauri/tauri.deployment.conf.json'), `${JSON.stringify(overlay, null, 2)}\n`);
console.log(`Stamped ${profile.deployment_id} (${profile.site_id}, ${origin.origin}) as ${identifier}.`);
