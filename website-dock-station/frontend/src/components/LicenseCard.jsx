import React, { useRef, useState } from 'react';
import { KeyRound, Upload } from 'lucide-react';
import { license as licenseApi } from '../services/api';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { TIER_NAME } from '../entitlements/pages';
import Field from './Field';

// The website's ORBS license, and the owner's recovery path: installing a signed license
// file is a safety capability, available in every state, so a docked ORB on an unlicensed
// website can always be licensed and redeployed from here. The website verifies the file;
// an invalid file never replaces the installed license.
export default function LicenseCard() {
  const entitlements = useEntitlements();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const license = entitlements.license;
  const provisioned = entitlements.manifest?.provisioned !== false;
  const canInstall = entitlements.status === 'reported' && entitlements.capability('license.install').allowed !== false;

  async function install(file) {
    setBusy(true); setMessage(''); setError('');
    try {
      const text = await file.text();
      let document;
      try { document = JSON.parse(text); } catch { throw new Error('That file is not an ORBS license (it is not JSON).'); }
      const result = await licenseApi.install(document);
      setMessage(`Installed: ${TIER_NAME[result.tier] || result.tier} edition${result.license_id ? ` · ${result.license_id}` : ''}.`);
      await entitlements.refresh();
    } catch (reason) {
      setError(reason?.message || 'The license could not be installed.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  let summary = 'Not reported by this website';
  if (entitlements.status === 'reported') {
    if (!provisioned) summary = 'Licensing not provisioned on this server yet · existing capabilities unchanged';
    else if (entitlements.licensedTier) summary = `${TIER_NAME[entitlements.licensedTier]} edition · valid`;
    else summary = license?.message || 'No valid license';
  }

  return <div className="card">
    <h3 className="flex items-center gap-2" style={{ marginBottom: 8 }}><KeyRound size={16} aria-hidden="true" /> ORBS license</h3>
    <Field label="Status" value={summary} />
    <Field label="License ID" value={license?.license_id} missing="None" mono />
    <Field label="Licensee" value={license?.licensee} missing="None" />
    <Field label="Expires" value={license?.expires_at || (license?.license_id ? 'Does not expire' : '')} missing="—" />
    {canInstall && provisioned && <div style={{ marginTop: 12 }}>
      <input ref={input} type="file" accept="application/json,.json" style={{ display: 'none' }}
        onChange={(event) => { const file = event.target.files?.[0]; if (file) void install(file); }} />
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => input.current?.click()}>
        <Upload size={16} /> {busy ? 'Verifying…' : entitlements.licensedTier ? 'Install a new license' : 'Install license file'}
      </button>
      <p className="text-xs text-muted" style={{ marginTop: 6 }}>The website checks the file's signature, site and domain before installing it. Upgrades take effect immediately.</p>
    </div>}
    {message && <p role="status" className="text-sm" style={{ marginTop: 8, color: 'var(--color-success)' }}>{message}</p>}
    {error && <p role="alert" className="text-danger text-sm" style={{ marginTop: 8 }}>{error}</p>}
  </div>;
}
