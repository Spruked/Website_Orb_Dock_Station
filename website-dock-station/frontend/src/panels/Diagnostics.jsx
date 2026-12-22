import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { auth, connection, devices as devicesApi, acoustic as acousticApi, dock, orb, runtime, tools as toolsApi } from '../services/api';
import { LEGACY_DEVELOPMENT_CONTRACT } from '../services/deployment';
import DiagnosticChat from '../components/DiagnosticChat';
import { Gate } from '../components/Restricted';

// Diagnostics — Website ORBS (Master Specification Rev 1.1, section 4).
// Same layout as the Desktop Dock: measured evidence in tabs, explicit unknowns, the
// diagnostic chat at the bottom. Every value is a measurement the website returned, with
// when it was measured and where it came from. Nothing here is a placeholder.

const POLL_MS = 5000;
const STALE_AFTER_S = 15;

// One measurement row.
// healthy: true = a measurement verified it; false = a measurement found it unhealthy;
// null/undefined = informational or not verified (a configured value is not proof of health).
function m(label, value, { healthy, source, measuredAt, reason } = {}) {
  const known = value !== null && value !== undefined && value !== '';
  return { label, value: known ? value : null, known, healthy: known && typeof healthy === 'boolean' ? healthy : null, source, measuredAt, reason };
}
function notConnected(label, reason) {
  return { label, value: null, known: false, healthy: null, source: 'none yet', measuredAt: null, reason };
}
function show(value) {
  if (value === true) return 'yes';
  if (value === false) return 'no';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

// Turn each Orb Weaver answer into measurement rows for its section.
function apiRows(api) {
  if (!api) return [m('Orb Weaver API reachable', null, { source: 'GET /api/auth/me', reason: 'Not measured yet' })];
  return [
    m('Orb Weaver API reachable', api.ok, { healthy: api.ok, source: 'GET /api/auth/me', measuredAt: api.at, reason: api.error || 'Owner session request answered' }),
    m('Response time (ms)', api.ok ? api.ms : null, { healthy: api.ok ? api.ms < 2000 : undefined, source: 'Owner session request alone (measured by this station)', measuredAt: api.at }),
  ];
}
function intelligenceRows(caps, at) {
  const llm = caps?.local_llm;
  if (!llm) return [m('Reasoning provider', null, { source: 'GET /api/orb/capabilities', reason: 'Capabilities not reported' })];
  const source = 'GET /api/orb/capabilities';
  return [
    m('Provider', llm.provider, { healthy: null, source, measuredAt: at }),
    m('Model', llm.model_lock || llm.model, { healthy: null, source, measuredAt: at }),
    m('Configured', llm.configured, { healthy: llm.configured === true, source, measuredAt: at }),
    m('Ready (runtime report)', llm.ready, { healthy: llm.ready === true, source, measuredAt: at, reason: llm.ready === null ? 'Runtime has not checked yet' : undefined }),
    m('Endpoint', llm.endpoint, { healthy: null, source, measuredAt: at }),
    ...(caps?.host === 'contract' ? [] : [notConnected('NVIDIA Nemotron', 'Nemotron is not connected by the selected Orb Weaver host.')]),
  ];
}
function voiceRows(caps, at) {
  const tts = caps?.local_tts;
  const voice = caps?.voice;
  const source = 'GET /api/orb/capabilities';
  const rows = [];
  if (tts) {
    rows.push(m('Speech synthesis provider', tts.provider, { healthy: null, source, measuredAt: at }));
    rows.push(m('Speech synthesis voice', tts.voice, { healthy: null, source, measuredAt: at }));
    rows.push(m('Speech synthesis ready', tts.ready, { healthy: tts.ready === true, source, measuredAt: at, reason: tts.ready === null ? 'Runtime has not checked yet' : undefined }));
  } else rows.push(m('Speech synthesis', null, { source, reason: 'Not reported' }));
  if (voice) rows.push(m('Speech recognition engine', voice.stt?.provider || voice.recorded_audio_stt, { healthy: null, source, measuredAt: at }));
  if (caps?.host !== 'contract') rows.push(notConnected('Voice Studio', 'Voice Studio is not connected by the selected Orb Weaver host.'));
  return rows;
}
function siteWorldRows(sw, at) {
  const source = 'GET /api/orb/site-world-diagnostics';
  if (!sw) return [m('Site World', null, { source, reason: 'Not reported' })];
  const rows = [
    m('Site World loaded', sw.site_world_loaded, { healthy: sw.site_world_loaded === true, source, measuredAt: at }),
    m('Artifacts loaded', Array.isArray(sw.artifacts) ? `${sw.artifacts.filter((a) => a.loaded).length} of ${sw.artifacts.length}` : null, { healthy: Array.isArray(sw.artifacts) && sw.artifacts.length > 0 && sw.artifacts.every((a) => a.loaded), source, measuredAt: at }),
    m('Fresh crawl provenance', sw.fresh_crawl_provenance, { healthy: Boolean(sw.fresh_crawl_provenance), source, measuredAt: at, reason: sw.fresh_crawl_provenance ? undefined : 'No fresh crawl recorded for this domain' }),
  ];
  (sw.artifacts || []).forEach((artifact) => rows.push(m(artifact.name, artifact.loaded ? `loaded${artifact.record_count != null ? ` · ${artifact.record_count} records` : ''}${artifact.updated_at ? ` · ${artifact.updated_at}` : ''}` : false,
    { healthy: artifact.loaded === true, source, measuredAt: at, reason: artifact.loaded ? undefined : 'Artifact not present' })));
  return rows;
}
function governanceRows(station, at) {
  const source = 'GET /api/projects/{id}/orb-dock';
  if (!station) return [m('Dock Station record', null, { source, reason: 'Not reported' })];
  const doctrine = station.locked_doctrine || {};
  const compile = station.compile || {};
  const publication = station.publication || {};
  return [
    m('Locked doctrine rules', doctrine.rules ? doctrine.rules.length : null, { healthy: Boolean(doctrine.rules?.length), source, measuredAt: at }),
    m('Doctrine hash', doctrine.hash, { healthy: Boolean(doctrine.hash), source, measuredAt: at }),
    m('Draft publishable', compile.publishable, { healthy: compile.publishable === true, source, measuredAt: at }),
    m('Compile blockers', (compile.blockers || []).length, { healthy: (compile.blockers || []).length === 0, source, measuredAt: at, reason: (compile.blockers || []).map((b) => b.message || b.code || JSON.stringify(b)).join('; ') || undefined }),
    m('Compile warnings', (compile.warnings || []).length, { healthy: (compile.warnings || []).length === 0, source, measuredAt: at, reason: (compile.warnings || []).map((w) => w.message || w.code || JSON.stringify(w)).join('; ') || undefined }),
    m('Published policy version', publication.version || null, { healthy: publication.status === 'published', source, measuredAt: at, reason: publication.status === 'published' ? undefined : 'Not published' }),
  ];
}
const READINESS_LABEL = {
  COGNITION_READY: 'Cognition', KOKORO_READY: 'Speech synthesis (legacy)', TTS_READY: 'Speech synthesis', STT_READY: 'Speech recognition',
  SITE_WORLD_READY: 'Site World', POINTER_READY: 'Pointer targets', GOVERNANCE_READY: 'Governance trace',
};
function readinessRows(readiness) {
  const source = 'POST /api/orb/startup-readiness (live probe)';
  if (!readiness) return [m('Live readiness probe', null, { source, reason: 'Run the probe to measure the live path. It warms models and synthesizes a test phrase.' })];
  if (readiness.error) return [m('Live readiness probe', false, { healthy: false, source, measuredAt: readiness.at, reason: readiness.error })];
  const result = readiness.result;
  const rows = [m('Overall state', result.state, { healthy: result.ready === true, source, measuredAt: readiness.at, reason: `${result.elapsed_ms} ms` })];
  (result.required || Object.keys(result.proofs || {})).forEach((name) => {
    const proof = result.proofs?.[name] || {};
    const detail = proof.error || [proof.runtime || proof.provider || proof.engine, proof.model || proof.voice, proof.route].filter(Boolean).join(' · ');
    rows.push(m(READINESS_LABEL[name] || name, proof.ready === undefined ? null : proof.ready, { healthy: proof.ready === true, source, measuredAt: readiness.at, reason: detail || undefined }));
  });
  return rows;
}

// Optional host reports: a 404 means the website does not provide it (shown as not connected),
// a 403 means the edition does not include it.
function optional(result) {
  if (result.status === 'fulfilled') return { data: result.value };
  const reason = result.reason;
  if (reason?.status === 404 || reason?.status === 405) return { missing: true };
  if (reason?.status === 403) return { restricted: reason.message };
  return { error: reason?.message || 'Not answered' };
}

function servicesRows(report, at) {
  const source = 'GET /api/dock/runtime/services';
  if (!report) return [notConnected('Runtime services', 'Not measured yet')];
  if (report.missing) return [notConnected('Runtime services', 'This website does not report its services yet.')];
  if (report.restricted || report.error) return [m('Runtime services', null, { source, reason: report.restricted || report.error })];
  const data = report.data;
  const rows = data.services.map((item) => m(item.name, item.state, {
    healthy: item.state === 'ready' ? true : item.state === 'degraded' || item.state === 'unavailable' ? false : undefined,
    source: `${source} · ${item.owner}`,
    measuredAt: item.measured_at || undefined,
    reason: [item.detail, item.error, item.measured_at ? null : 'Readiness not measured; run the live readiness probe'].filter(Boolean).join(' · ') || undefined,
  }));
  rows.push(m('Last readiness probe', data.last_readiness_probe, { source, measuredAt: data.last_readiness_probe || undefined, reason: data.last_readiness_probe ? undefined : 'Not run since the website started' }));
  return rows;
}

function toolRows(report, auditReport, at) {
  const source = 'GET /api/dock/runtime/capabilities';
  if (!report) return [notConnected('Website tools', 'Not measured yet')];
  if (report.missing) return [notConnected('Website tools', 'This website does not report its runtime capabilities yet.')];
  if (report.restricted || report.error) return [m('Website tools', null, { source, reason: report.restricted || report.error })];
  const tools = report.data.tools;
  const off = tools.filter((tool) => !tool.states.enabled);
  const rows = [
    m('Tools registered', tools.length, { source, measuredAt: at }),
    m('Tools on', tools.length - off.length, { source, measuredAt: at, reason: off.length ? `Off: ${off.map((tool) => tool.id).join(', ')}` : 'All tools on' }),
  ];
  for (const tool of tools) {
    const last = tool.last_action;
    if (!last) continue;
    const ok = ['completed', 'accepted', 'success', 'succeeded'].includes(String(last.status));
    const bad = ['failed', 'refused', 'disabled_by_owner', 'error'].includes(String(last.status));
    rows.push(m(`${tool.id} · last ${last.event.replace(/_/g, ' ')}`, last.status, { healthy: ok ? true : bad ? false : undefined, source: 'Action receipts', measuredAt: last.at, reason: last.detail || last.origin || undefined }));
  }
  if (auditReport?.data) {
    const entries = auditReport.data.entries || [];
    const refusals = entries.filter((entry) => entry.event === 'refusal').length;
    rows.push(m('Refusals in the last receipts', refusals, { healthy: undefined, source: 'GET /api/dock/tools/audit', measuredAt: at, reason: `${entries.length} receipts read` }));
  } else if (auditReport?.restricted) {
    rows.push(m('Action receipts', null, { source: 'GET /api/dock/tools/audit', reason: auditReport.restricted }));
  }
  return rows;
}

function deviceRows(report, at) {
  const source = 'GET /api/dock/devices/policy';
  if (!report) return [notConnected('Input devices', 'Not measured yet')];
  if (report.missing) return [notConnected('Input devices', 'This website does not report a device policy yet.')];
  if (report.restricted || report.error) return [m('Input devices', null, { source, reason: report.restricted || report.error })];
  const data = report.data;
  const measured = data.measured || {};
  return [
    m('Microphone preference', data.microphone?.preference, { source, measuredAt: at }),
    m('Microphone fallback', data.microphone?.fallback, { source, measuredAt: at }),
    m('Camera observation', data.camera?.observation, { source, measuredAt: at }),
    m('Sessions on the camera microphone', measured.camera_microphone_sessions, { source, measuredAt: measured.measured_at, reason: measured.measured_at ? undefined : 'Not measured by the website' }),
    m('Sessions on the default microphone', measured.default_microphone_sessions, { source, measuredAt: measured.measured_at }),
    m('Microphone failures', measured.microphone_failures, { healthy: typeof measured.microphone_failures === 'number' ? measured.microphone_failures === 0 : undefined, source, measuredAt: measured.measured_at }),
  ];
}

function soundRows(report, at) {
  const source = 'GET /api/dock/acoustic/profile';
  if (!report) return [notConnected('Acoustic profile', 'Not measured yet')];
  if (report.missing) return [notConnected('Acoustic profile', 'This website does not report an acoustic profile yet.')];
  if (report.restricted || report.error) return [m('Acoustic profile', null, { source, reason: report.restricted || report.error })];
  const data = report.data;
  const canonical = data.sounds.filter((sound) => sound.source === 'canonical');
  const muted = data.events.filter((event) => !event.enabled);
  const changed = data.events.filter((event) => event.selected_sound_id !== event.canonical_sound_id);
  const missingCanonical = data.events.filter((event) => !data.sounds.some((sound) => sound.id === event.canonical_sound_id));
  return [
    m('Sound events', data.events.length, { source, measuredAt: at }),
    m('Canonical sounds present', canonical.length, { healthy: missingCanonical.length ? false : undefined, source, measuredAt: at, reason: missingCanonical.length ? `Missing canonical sound for: ${missingCanonical.map((event) => event.id).join(', ')}` : undefined }),
    m('Master volume', typeof data.master_volume === 'number' ? `${Math.round(data.master_volume * 100)}%` : null, { source, measuredAt: at }),
    m('Muted events', muted.length, { source, measuredAt: at, reason: muted.map((event) => event.label).join(', ') || undefined }),
    m('Events using a non-canonical sound', changed.length, { source, measuredAt: at, reason: changed.map((event) => event.label).join(', ') || undefined }),
    m('Installed sound packages', Array.isArray(data.packages) ? data.packages.length : null, { source, measuredAt: at }),
  ];
}

export default function Diagnostics({ project }) {
  const [api, setApi] = useState(null);
  const [caps, setCaps] = useState(null);
  const [capsAt, setCapsAt] = useState(null);
  const [siteWorld, setSiteWorld] = useState(null);
  const [siteWorldAt, setSiteWorldAt] = useState(null);
  const [station, setStation] = useState(null);
  const [stationAt, setStationAt] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [extra, setExtra] = useState({});
  const [extraAt, setExtraAt] = useState(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  // Only Orb Weaver's development host takes a site ID; contract hosts know their own site.
  const legacyHost = connection.contract() === LEGACY_DEVELOPMENT_CONTRACT;
  const [siteId, setSiteId] = useState(legacyHost ? 'orb-weaver' : '');
  const [errors, setErrors] = useState([]);
  const [active, setActive] = useState('runtime');
  const [clock, setClock] = useState(Date.now());
  const alive = useRef(true);

  const domain = project?.domain || '';
  const poll = useCallback(async () => {
    if (!project) return;
    const timedMe = (async () => { const started = performance.now(); await auth.me(); return Math.round(performance.now() - started); })();
    const results = await Promise.allSettled([timedMe, orb.capabilities(), domain ? orb.siteWorldDiagnostics(domain) : Promise.reject(new Error('No website domain')), dock.get(project.id)]);
    if (!alive.current) return;
    const now = new Date().toISOString();
    const problems = [];
    const [meResult, capsResult, swResult, stationResult] = results;
    setApi(meResult.status === 'fulfilled'
      ? { ok: true, ms: meResult.value, at: now }
      : { ok: false, at: now, error: meResult.reason?.message });
    if (capsResult.status === 'fulfilled') { setCaps(capsResult.value); setCapsAt(now); } else problems.push(`Capabilities: ${capsResult.reason?.message}`);
    if (swResult.status === 'fulfilled') { setSiteWorld(swResult.value); setSiteWorldAt(now); } else problems.push(`Site World: ${swResult.reason?.message}`);
    if (stationResult.status === 'fulfilled') { setStation(stationResult.value); setStationAt(now); } else problems.push(`Dock Station record: ${stationResult.reason?.message}`);
    setErrors(problems);
    const [servicesResult, capabilitiesResult, auditResult, devicesResult, soundResult] = await Promise.allSettled([
      runtime.services(), runtime.capabilities(), toolsApi.audit(50), devicesApi.policy(), acousticApi.profile(),
    ]);
    if (!alive.current) return;
    setExtra({
      services: optional(servicesResult), capabilities: optional(capabilitiesResult), audit: optional(auditResult),
      devices: optional(devicesResult), sound: optional(soundResult),
    });
    setExtraAt(new Date().toISOString());
  }, [project, domain]);

  useEffect(() => {
    alive.current = true;
    void poll();
    const timer = window.setInterval(() => { void poll(); }, POLL_MS);
    const tick = window.setInterval(() => setClock(Date.now()), 1000);
    return () => { alive.current = false; window.clearInterval(timer); window.clearInterval(tick); };
  }, [poll]);

  async function runReadiness() {
    setReadinessBusy(true);
    const targetUrl = project.primary_url || (domain ? `https://${domain}/` : '');
    try {
      const result = await orb.startupReadiness({ siteId: siteId.trim(), targetUrl });
      setReadiness({ result, at: new Date().toISOString() });
    } catch (reason) {
      setReadiness({ error: reason?.message || 'The readiness probe failed.', at: new Date().toISOString() });
    } finally {
      setReadinessBusy(false);
    }
  }

  const sections = [
    { id: 'runtime', label: 'Runtime readiness', rows: readinessRows(readiness) },
    { id: 'services', label: 'Services', rows: servicesRows(extra.services, extraAt) },
    { id: 'tools', label: 'Tools', rows: toolRows(extra.capabilities, extra.audit, extraAt) },
    { id: 'devices', label: 'Devices', rows: deviceRows(extra.devices, extraAt) },
    { id: 'sound', label: 'Sound', rows: soundRows(extra.sound, extraAt) },
    { id: 'api', label: 'API', rows: apiRows(api) },
    { id: 'intelligence', label: 'Intelligence', rows: intelligenceRows(caps, capsAt) },
    { id: 'voice', label: 'Voice', rows: voiceRows(caps, capsAt) },
    { id: 'site_world', label: 'Site World', rows: siteWorldRows(siteWorld, siteWorldAt) },
    { id: 'governance', label: 'Governance', rows: governanceRows(station, stationAt) },
    { id: 'installation', label: 'Installation & loader', rows: [notConnected('Loader connectivity', 'Orb Weaver does not report loader connectivity for an installation yet.'), notConnected('Registered site', 'The website does not report its ORB install registration yet.')] },
    { id: 'websocket', label: 'WebSocket', rows: [notConnected('Connection and recovery', 'No WebSocket measurement source is connected yet.')] },
    { id: 'pointer', label: 'Pointer', rows: [notConnected('Resolution, verification and blocked targets', 'Pointer readiness for one route is included in Runtime readiness; full pointer diagnostics are not connected yet.')] },
    { id: 'lidar', label: 'LiDAR', rows: [notConnected('Movement and positioning', 'No LiDAR measurement source is connected yet.')] },
    { id: 'vault', label: 'Vault', rows: [notConnected('Storage and persistence', 'No Vault measurement source is connected yet.')] },
    { id: 'marketplace', label: 'Marketplace', rows: [notConnected('Authentication and package validation', 'The Marketplace plugin is not built yet.')] },
  ];
  const selected = sections.find((section) => section.id === active) || sections[0];
  const latestMeasured = selected.rows.map((row) => row.measuredAt).filter(Boolean).sort().pop() || '';

  return <div className="p-6 diagnostics-workspace" style={{ width: '100%', boxSizing: 'border-box' }}>
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>Diagnostics</h1>
    <p className="text-secondary">Measured evidence and explicit unknowns for {domain || 'the website'}. Refreshes every five seconds; the live readiness probe runs only when you start it.</p>
    {errors.length > 0 && <div role="alert" className="text-warning text-sm" style={{ marginTop: 8 }}>{errors.join(' · ')}</div>}

    <div className="diagnostic-tabs" role="tablist" aria-label="Diagnostic sections">
      {sections.map((section) => <button key={section.id} type="button" role="tab" aria-selected={selected.id === section.id}
        className={`diagnostic-tab ${selected.id === section.id ? 'diagnostic-tab-active' : ''}`} onClick={() => setActive(section.id)}>{section.label}</button>)}
    </div>

    <section className="card mb-4" aria-label={selected.label}>
      <div className="card-header">
        <h2 className="card-title">{selected.label}</h2>
        {selected.id === 'runtime' && <div className="flex gap-2 items-center">
          {legacyHost && <>
            <label className="text-xs text-muted" htmlFor="readiness-site">ORB site ID</label>
            <input id="readiness-site" className="input" style={{ width: 160 }} value={siteId} onChange={(event) => setSiteId(event.target.value)} />
          </>}
          <button type="button" className="btn btn-primary" disabled={readinessBusy || (legacyHost && !siteId.trim())} onClick={() => void runReadiness()}>
            <PlayCircle size={16} /> {readinessBusy ? 'Probing the live path…' : 'Run live readiness probe'}
          </button>
        </div>}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', textAlign: 'left' }}>
          <thead><tr><th aria-label="Health" /><th>Measurement</th><th>Value</th><th>Measured / age</th><th>Source</th></tr></thead>
          <tbody>{selected.rows.map((row, index) => {
            const measuredAt = row.measuredAt ? Date.parse(row.measuredAt) : NaN;
            const age = Number.isNaN(measuredAt) ? null : Math.max(0, (clock - measuredAt) / 1000);
            const stale = selected.id !== 'runtime' && age !== null && age > STALE_AFTER_S;
            const light = stale || !row.known ? 'neutral' : row.healthy === true ? 'green' : row.healthy === false ? 'red' : 'neutral';
            const lightLabel = { green: 'verified healthy', red: 'measured unhealthy', neutral: stale ? 'stale' : row.known ? 'reported, not verified' : 'not measured' }[light];
            return <tr key={`${row.label}-${index}`} title={row.reason || lightLabel}>
              <td style={{ padding: '8px 6px', width: 28 }}><span className={`health-light health-light-${light}`} aria-label={lightLabel} /></td>
              <td style={{ padding: '8px 6px' }}>{row.label}{row.reason && <div className="text-xs text-muted">{row.reason}</div>}</td>
              <td style={{ wordBreak: 'break-word' }}>{!row.known ? 'unknown' : stale ? 'unknown (stale)' : show(row.value)}</td>
              <td>{age === null ? 'not measured' : `${new Date(measuredAt).toLocaleTimeString()} / ${Math.floor(age)}s`}</td>
              <td className="text-xs">{row.source}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </section>

    <Gate capability="diagnostics.chat" feature="ORB diagnostic chat">
      <DiagnosticChat project={project} context={{ label: selected.label, capturedAt: latestMeasured }} />
    </Gate>
  </div>;
}
