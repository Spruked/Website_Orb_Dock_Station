import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plug, Unplug, RefreshCw, AlertTriangle, Clock } from 'lucide-react';
import { dock, assetUrl, ApiError } from '../services/api';
import { TIER_NAME } from '../entitlements/pages';
import Field from '../components/Field';
import LicenseCard from '../components/LicenseCard';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { restrictionText } from '../components/Restricted';

// ORB Docking Bay — Website ORBS.
//
// Docked   = the deployed ORB is withdrawn from the live website for maintenance and
//            sits in the bay. Visitors do not see it.
// Deployed = the ORB is live on the website for visitors. The bay is empty.
//
// The ORB shown in the bay is the deployed ORB: the identity and skin come from the
// published policy that Orb Weaver serves to the live site, never from this station
// and never from the unpublished draft.

const POLL_MS = 5000;

function shortHash(value) {
  return value ? `${String(value).slice(0, 12)}…` : '';
}
function when(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function DockConfirm({ target, domain, busy, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const docking = target === 'docked';
  return <div className="card" role="dialog" aria-modal="false" aria-labelledby="dock-confirm-title" style={{ marginTop: 16, borderColor: docking ? 'var(--color-warning)' : 'var(--color-border)' }}>
    <h3 id="dock-confirm-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      {docking ? <AlertTriangle size={18} color="var(--color-warning)" /> : <Unplug size={18} />}
      {docking ? 'Dock the ORB for maintenance' : 'Deploy the ORB to the live website'}
    </h3>
    {docking ? <>
      <p className="text-secondary" style={{ marginTop: 8 }}>
        Docking withdraws the ORB from {domain || 'the live website'}. Visitors will not see or hear it until it is deployed again.
      </p>
      <p style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <Clock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>When possible, dock during the website's off-peak hours so the fewest visitors lose their guide.</span>
      </p>
      <p className="text-xs text-muted" style={{ marginTop: 6 }}>
        Off-peak hours are not measured yet: hourly traffic needs the GA4 integration, which is not connected in this station.
      </p>
    </> : <p className="text-secondary" style={{ marginTop: 8 }}>
      The published ORB returns to {domain || 'the live website'} and becomes visible to visitors.
    </p>}
    <label className="text-xs text-muted" htmlFor="dock-reason" style={{ display: 'block', marginTop: 12 }}>Reason (recorded with the change)</label>
    <input id="dock-reason" className="input" style={{ marginTop: 4 }} value={reason} maxLength={300}
      placeholder={docking ? 'For example: voice provider maintenance' : 'For example: maintenance complete'}
      onChange={(event) => setReason(event.target.value)} />
    <div className="flex gap-3" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={busy || !reason.trim()} title={!reason.trim() ? 'Enter the reason first; it is recorded with the change.' : undefined} onClick={() => onConfirm(reason.trim())}>
        {docking ? <><Plug size={16} /> Dock now</> : <><Unplug size={16} /> Deploy now</>}
      </button>
    </div>
  </div>;
}

export default function DockingBay({ project }) {
  const projectId = project?.id;
  const entitlements = useEntitlements();
  const [station, setStation] = useState(null);
  const [stationError, setStationError] = useState('');
  const [presence, setPresence] = useState(null);
  const [presenceState, setPresenceState] = useState('checking'); // checking | ok | not_available | error
  const [presenceError, setPresenceError] = useState('');
  const [confirmTarget, setConfirmTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [polledAt, setPolledAt] = useState(null);
  const active = useRef(true);

  const refresh = useCallback(async () => {
    if (!projectId) return;
    const [stationResult, presenceResult] = await Promise.allSettled([dock.get(projectId), dock.presence(projectId)]);
    if (!active.current) return;
    if (stationResult.status === 'fulfilled') { setStation(stationResult.value); setStationError(''); }
    else setStationError(stationResult.reason?.message || 'The website did not return the Dock Station record.');
    if (presenceResult.status === 'fulfilled') {
      setPresence(presenceResult.value); setPresenceState('ok'); setPresenceError('');
    } else {
      const reason = presenceResult.reason;
      if (reason instanceof ApiError && reason.notAvailable) { setPresence(null); setPresenceState('not_available'); setPresenceError(''); }
      else { setPresenceState('error'); setPresenceError(reason?.message || 'Presence could not be read.'); }
    }
    setPolledAt(new Date());
  }, [projectId]);

  useEffect(() => {
    active.current = true;
    setStation(null); setPresence(null); setPresenceState('checking'); setConfirmTarget('');
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, POLL_MS);
    return () => { active.current = false; window.clearInterval(timer); };
  }, [refresh]);

  async function changePresence(target, reason) {
    setBusy(true); setActionError('');
    try {
      const result = await dock.setPresence(projectId, target, reason);
      // Apply the server's answer immediately; polling reconciles the rest.
      if (result && result.state) setPresence(result);
      setConfirmTarget('');
      await refresh();
    } catch (reason) {
      setActionError(reason?.message || 'The website did not accept the change.');
    } finally {
      setBusy(false);
    }
  }

  if (!project) {
    return <div className="docking-screen p-6">
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>ORB Docking Station</h1>
      <p className="text-secondary">Select a website to see its ORB.</p>
    </div>;
  }

  // The deployed ORB's identity comes from the published policy. Older Orb Weaver
  // servers do not report it in the Dock Station record; the bay says so rather than
  // showing the draft skin or a bundled image in its place.
  const identity = station?.deployed_orb_identity || null;
  const presenceKnown = presenceState === 'ok' && (presence?.state === 'docked' || presence?.state === 'deployed');
  const docked = presenceKnown && presence.state === 'docked';
  const deployed = presenceKnown && presence.state === 'deployed';
  const publication = station?.publication || {};
  const published = publication.status === 'published' && publication.version > 0;
  // Redeploying restores the last authorized configuration. When the host reports
  // `deployable` (a verified installed runtime or a publication), that decides; older
  // hosts without the field fall back to requiring an Orb Weaver publication.
  const hostReportsDeployable = typeof presence?.deployable === 'boolean';
  const deployBasisReady = hostReportsDeployable ? presence.deployable : published;
  const deployDecision = entitlements.capability('orb.deploy');
  const deployLicensed = deployDecision.allowed !== false;
  const deployBlockedReason = !deployLicensed
    ? restrictionText(deployDecision, entitlements)
    : !deployBasisReady
      ? (hostReportsDeployable ? (presence.basis_detail || 'The website reports no verified configuration to deploy.') : 'Publish the ORB policy before deploying.')
      : '';
  const crawl = station?.latest_crawl || null;
  const llm = station?.configuration?.llm || {};
  const doctrine = station?.locked_doctrine || {};
  const compile = station?.compile || {};
  const domain = project.domain || '';

  let heading = 'Checking presence';
  let subheading = 'Asking the website whether the ORB is docked or live.';
  if (presenceState === 'not_available') {
    heading = 'Presence not available';
    subheading = 'This website does not provide the docking presence control yet, so the station cannot dock, deploy or confirm where the ORB is.';
  } else if (presenceState === 'error') {
    heading = 'Presence unknown';
    subheading = presenceError;
  } else if (docked) {
    heading = 'Docked';
    subheading = `Off the live site for maintenance · visitors to ${domain || 'the website'} do not see the ORB`;
  } else if (deployed) {
    heading = 'Deployed';
    subheading = `Live on ${domain || 'the website'} · the bay is empty while the ORB serves visitors`;
  }

  const seatImage = docked && identity?.asset_path ? assetUrl(identity.asset_path) : '';

  return <div className="docking-screen p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>ORB Docking Station</h1>
    <p className="text-secondary">The ORB docks here for maintenance. Docking and deploying move the same published ORB between this bay and the live website.</p>

    <div className="docking-bay">
      <div className={'orb-seat ' + (seatImage ? 'occupied' : '')}>
        {seatImage
          ? <img key={seatImage} src={seatImage} alt={`${identity.display_name || 'Deployed ORB'} docked in the station`} />
          : docked
            ? <div className="text-xs text-muted" style={{ textAlign: 'center', padding: 16 }}>Docked, but the website did not report the deployed ORB's identity</div>
            : <Plug size={48} aria-label={deployed ? 'Empty docking bay: the ORB is live on the website' : 'Docking bay: presence unknown'} style={{ opacity: deployed ? 1 : 0.4 }} />}
      </div>
    </div>

    <div className="docking-controls">
      <h2>{heading}</h2>
      <p className="text-secondary">{subheading}</p>
      <div className="flex gap-3" style={{ justifyContent: 'center', marginTop: 24 }}>
        <button type="button" className="btn btn-primary" disabled={!deployed || busy} onClick={() => { setActionError(''); setConfirmTarget('docked'); }}>
          <Plug size={16} /> Dock ORB
        </button>
        <button type="button" className="btn btn-secondary" disabled={!docked || busy || Boolean(deployBlockedReason)} title={deployBlockedReason || undefined}
          onClick={() => { setActionError(''); setConfirmTarget('deployed'); }}>
          <Unplug size={16} /> Deploy ORB
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { void refresh(); }}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      {docked && deployBlockedReason && <p className="text-warning text-sm" style={{ marginTop: 12 }}>Deploy unavailable: {deployBlockedReason}</p>}
      {confirmTarget && <DockConfirm target={confirmTarget} domain={domain} busy={busy}
        onCancel={() => setConfirmTarget('')} onConfirm={(reason) => changePresence(confirmTarget, reason)} />}
      {actionError && <p role="alert" className="text-danger" style={{ marginTop: 16 }}>{actionError}</p>}
      <p className="text-xs text-muted" style={{ marginTop: 12 }}>
        <Clock size={12} style={{ verticalAlign: '-2px' }} /> Dock for maintenance during off-peak hours when possible.
        {polledAt ? ` · polled ${polledAt.toLocaleTimeString()}` : ''}
      </p>
    </div>

    {stationError && <div className="card" role="alert" style={{ borderColor: 'var(--color-warning)', marginBottom: 16 }}>
      <strong>Dock Station record {station ? 'stale' : 'unavailable'}</strong>
      <p className="text-secondary text-sm" style={{ marginTop: 6 }}>{stationError}{station ? ' Showing the last values the website returned.' : ''}</p>
    </div>}

    <LicenseCard />

    <div className="card">
      <h3>Website deployment</h3>
      <div style={{ marginTop: 8 }}>
        <Field label="Website" value={domain || project.name} />
        <Field label="Licensed edition" value={entitlements.licensedTier ? TIER_NAME[entitlements.licensedTier] : ''}
          missing={entitlements.status === 'unsupported' ? 'Not reported by this website' : entitlements.status === 'loading' ? 'Checking' : entitlements.manifest?.provisioned === false ? 'Licensing not provisioned yet' : 'No valid license'} />
        <Field label="Presence" value={presenceKnown ? presence.state : ''} missing={presenceState === 'not_available' ? 'Not provided by this server' : 'Unknown'} />
        <Field label="Presence changed" value={presenceKnown ? when(presence.changed_at) : ''} missing="Not reported" />
        <Field label="Presence reason" value={presenceKnown ? presence.reason : ''} missing="None recorded" />
        <Field label="Published policy" value={published ? `version ${publication.version}` : ''} missing="Not published" />
        <Field label="Published at" value={when(publication.published_at)} missing="Not published" />
        <Field label="Published policy hash" value={shortHash(publication.compiled_hash)} missing="Not published" mono />
      </div>
    </div>

    <div className="card">
      <h3>Deployed ORB</h3>
      <div style={{ marginTop: 8 }}>
        <Field label="Identity" value={identity?.display_name} missing="Not reported by this server" />
        <Field label="Skin" value={identity?.skin_id} missing="Not reported" mono />
        <Field label="Skin asset SHA-256" value={shortHash(identity?.asset_sha256)} missing="Not reported" mono />
        <Field label="Customization" value={identity?.customization_state} missing="Not reported" />
      </div>
      <p className="text-xs text-muted" style={{ marginTop: 8 }}>The bay shows only the published ORB that the live website receives. Draft changes appear here after publication.</p>
    </div>

    <div className="card">
      <h3>Site World</h3>
      <div style={{ marginTop: 8 }}>
        <Field label="Latest crawl" value={crawl ? `#${crawl.id} · ${crawl.status}` : ''} missing="No crawl recorded" />
        <Field label="Pages crawled" value={crawl?.pages_crawled ?? ''} missing="Not reported" />
        <Field label="Crawl finished" value={when(crawl?.end_time)} missing={crawl ? 'Not finished' : 'No crawl recorded'} />
        <Field label="Errors" value={crawl?.errors_count ?? ''} missing="Not reported" />
      </div>
    </div>

    <div className="card">
      <h3>Intelligence and voice</h3>
      <div style={{ marginTop: 8 }}>
        <Field label="Configured reasoning provider" value={llm.provider ? `${llm.provider}${llm.model ? ` · ${llm.model}` : ''}` : ''} missing="Not configured" />
        <Field label="Measured reasoning connection" value="" missing="Not measured" />
        <Field label="Voice provider" value={llm.voice_provider || station?.voice?.provider} missing="Not measured" />
      </div>
      <p className="text-xs text-muted" style={{ marginTop: 8 }}>Configured values are what is saved. Measured values appear only from a live measurement.</p>
    </div>

    <div className="card">
      <h3>Governance</h3>
      <div style={{ marginTop: 8 }}>
        <Field label="Locked doctrine" value={doctrine.rules ? `${doctrine.rules.length} rules` : ''} missing="Not reported" />
        <Field label="Doctrine hash" value={shortHash(doctrine.hash)} missing="Not reported" mono />
        <Field label="Draft compile" value={station ? (compile.publishable ? 'publishable' : `${(compile.blockers || []).length} blocker(s)`) : ''} missing="Not reported" />
        <Field label="Draft warnings" value={station ? (compile.warnings || []).length : ''} missing="Not reported" />
      </div>
      <p className="text-xs text-muted" style={{ marginTop: 8 }}>Docking changes presence only. It grants no action authority and does not change the published policy.</p>
    </div>
  </div>;
}
