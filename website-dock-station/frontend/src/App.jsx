import React, { useCallback, useEffect, useState } from 'react';
import { auth, connection, discoverContract, pairing, projects as projectApi, subscribeServiceStatus, onSignedOut } from './services/api';
import { DEVELOPMENT_BUILD, PROFILE } from './services/deployment';
import Layout from './components/Layout';
import PendingPage from './components/PendingPage';
import DockingBay from './panels/DockingBay';
import SeoSearchIntelligence from './panels/SeoSearchIntelligence';
import Diagnostics from './panels/Diagnostics';
import ToolsPermissions from './panels/ToolsPermissions';
import Overview from './panels/Overview';
import SpeechListening from './panels/SpeechListening';
import { EntitlementsProvider, useEntitlements } from './entitlements/EntitlementsContext';
import { RestrictedPage } from './components/Restricted';
import brandLogo from './assets/pro-prime-series-logo.png';

// Specified scope for pages not built yet — Master Specification Rev 1.1, section 4.
const PENDING = {
  overview: {
    title: 'Overview',
    purpose: 'Is my ORB working? Does it understand my website? Is it helping visitors? Is it producing measurable business value?',
    scope: ['Operational status', 'Last crawl and weave', 'Open issues', 'Knowledge freshness', 'Traffic, engagement and conversion summary'],
  },
  learning: {
    title: 'Learning & Development',
    purpose: 'What the Website ORB knows about the business, and what it is still learning.',
    scope: ['Established and developing business knowledge', 'Established and developing ORB capabilities', 'Business and website evidence', 'Conflicting business information', 'Knowledge gaps and observations', 'Site World retrievals', 'Website intelligence events', 'Owner-supplied business knowledge (seed files)', 'Governed promotion and A.I.M.S. retention', 'Visitor statements are never verified business facts'],
  },
  speech: {
    title: 'Speech & Listening',
    purpose: 'Operational voice settings. Commercial voice changes go through the ORBS Marketplace.',
    scope: ['Voice Studio connectivity', 'Speech recognition (STT) configuration and diagnostics', 'Speech synthesis (TTS) configuration and diagnostics', 'Installed voice identity', 'Visitor microphone consent', 'Temporary speech bubble (FR-09; no visitor transcript)', 'Measured voice latency', 'Audio failures', 'Voice preview'],
  },
  intelligence: {
    title: 'Intelligence & Models',
    purpose: 'The configured reasoning provider beside what the runtime actually measured.',
    scope: ['Configured provider and model', 'Measured connection', 'Inference latency', 'Throughput', 'Errors', 'Fallback activity', 'Last successful measurement'],
  },
  tools: {
    title: 'Tools & Permissions',
    purpose: 'What the Website ORB can do, and under what authority. A switch never grants execution authority.',
    scope: ['Website knowledge', 'DOM observation and route recovery', 'LiDAR positioning', 'Verified Point/Ping', 'Voice and human escalation', 'Commerce lookup', 'MORB research', 'Analytics', 'Integrations', 'Marketplace entitlements', 'Implemented / available / configured / enabled / unavailable / awaiting approval'],
  },
  visitors: {
    title: 'Visitor Interactions',
    purpose: 'Understand visitor needs, interaction quality and unresolved business opportunities.',
    scope: ['Consent-governed sessions', 'Owner-side transcripts where permitted', 'Questions and responses', 'Pages visited', 'Point/Ping outcomes', 'Unresolved needs', 'Human escalations', 'Conversion events'],
  },
  statistics: {
    title: 'Statistics & Conversions',
    purpose: 'The measurable commercial value of the installed ORB. Dashboards show "Not measured" until real telemetry exists.',
    scope: ['Visitors, sessions, page views, sources', 'ORB-assisted sessions and engagement', 'Guidance success', 'Carts, orders, revenue', 'Leads and bookings', 'Returning visitors', 'Reliability', 'Assisted vs unassisted comparison (correlation is not causal lift)'],
  },
  marketplace: {
    title: 'ORBS Marketplace',
    purpose: 'The official channel for skins, motion packages and voice identities.',
    scope: ['Account sign-in', 'My collection', 'Private Studio access', 'Live preview on this ORB', 'Entitlement checks', 'Validated install and rollback'],
  },
};

function NotPaired() {
  return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg)' }}>
    <div className="card" style={{ width: 460, textAlign: 'center' }}>
      <img src={brandLogo} alt="Pro Prime Series AI" width={96} height={96} style={{ borderRadius: 16 }} />
      <h2 style={{ fontSize: 20, marginTop: 12 }}>This Dock Station is not paired</h2>
      <p className="text-secondary text-sm" style={{ marginTop: 8 }}>
        {PROFILE?.invalid || 'Every Dock Station is manufactured by Orb Weaver for one website ORB. This installation has no deployment profile, so it cannot connect to any website.'}
      </p>
      <p className="text-xs text-muted" style={{ marginTop: 12 }}>Install the Dock Station that came with your Website ORBS deployment package.</p>
    </div>
  </div>;
}

function Pairing({ onSignedIn, onCancel }) {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const profile = connection.profile;
  const mismatch = confirm && password !== confirm;
  const tooShort = password && password.length < 12;

  async function submit(event) {
    event.preventDefault();
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      await discoverContract();
      const user = await pairing.complete(code.trim(), email.trim(), password);
      setPassword(''); setConfirm(''); setCode('');
      onSignedIn(user);
    } catch (reason) {
      setError(reason?.message || 'Pairing failed.');
    } finally {
      setBusy(false);
    }
  }

  return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg)' }}>
    <form className="card" style={{ width: 440 }} onSubmit={submit}>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <img src={brandLogo} alt="Pro Prime Series AI" width={96} height={96} style={{ borderRadius: 16 }} />
        <h2 style={{ fontSize: 20, marginTop: 10 }}>Pair this Dock Station</h2>
        <p className="text-secondary" style={{ fontSize: 13 }}>{profile ? `${profile.orbName} · ${profile.websiteName}` : 'Development connection'}</p>
        <p className="text-xs text-muted" style={{ marginTop: 6 }}>Enter the one-time pairing code from your deployment package, then choose the email and password you will sign in with. The code works once.</p>
      </div>
      <div className="flex flex-col gap-3">
        <label className="text-xs text-muted" htmlFor="pair-code">Pairing code</label>
        <input id="pair-code" className="input mono" autoComplete="one-time-code" required placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <label className="text-xs text-muted" htmlFor="pair-email">Owner email</label>
        <input id="pair-email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="text-xs text-muted" htmlFor="pair-password">New password (at least 12 characters)</label>
        <input id="pair-password" className="input" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <label className="text-xs text-muted" htmlFor="pair-confirm">Confirm password</label>
        <input id="pair-confirm" className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {(mismatch || tooShort) && <p className="text-warning text-xs">{mismatch ? 'The passwords do not match.' : 'Use at least 12 characters.'}</p>}
        {error && <p role="alert" className="text-danger text-sm">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy || mismatch || tooShort || !code || !email || !password}>{busy ? 'Pairing…' : 'Pair and sign in'}</button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>I already have a password</button>
      </div>
    </form>
  </div>;
}

function Login({ onSignedIn }) {
  const [server, setServer] = useState(connection.server());
  const [pairingAvailable, setPairingAvailable] = useState(false);
  const [showPairing, setShowPairing] = useState(false);

  useEffect(() => {
    let alive = true;
    discoverContract()
      .then((declared) => { if (alive && declared?.pairing === 'available') { setPairingAvailable(true); setShowPairing(true); } })
      .catch(() => { /* reported when the owner signs in */ });
    return () => { alive = false; };
  }, []);
  const [assets, setAssets] = useState(connection.assets());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const profile = connection.profile;

  if (showPairing) return <Pairing onSignedIn={onSignedIn} onCancel={() => setShowPairing(false)} />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    if (!connection.paired) { connection.setServer(server); connection.setAssets(assets); }
    try {
      await discoverContract();
      const user = await auth.login(email.trim(), password);
      setPassword('');
      onSignedIn(user);
    } catch (reason) {
      setError(reason?.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-bg)' }}>
    <form className="card" style={{ width: 400 }} onSubmit={submit}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <img src={brandLogo} alt="Pro Prime Series AI" width={120} height={120} style={{ borderRadius: 16 }} />
        <div style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.14em', fontSize: 12, color: 'var(--color-accent-light)', marginTop: 8 }}>PRO PRIME SERIES AI LLC</div>
        <h2 style={{ fontSize: 22, marginTop: 10 }}>ORBS Website Dock Station</h2>
        <p className="text-secondary" style={{ fontSize: 13 }}>
          {profile ? `${profile.orbName} · ${profile.websiteName}` : 'Development connection'}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <label className="text-xs text-muted" htmlFor="login-email">Owner email</label>
        <input id="login-email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="text-xs text-muted" htmlFor="login-password">Password</label>
        <input id="login-password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {!connection.paired && <details open>
          <summary className="text-xs text-muted" style={{ cursor: 'pointer' }}>Development host (not available in shipped installations)</summary>
          <label className="text-xs text-muted" htmlFor="login-server" style={{ display: 'block', marginTop: 8 }}>Website host address</label>
          <input id="login-server" className="input" value={server} onChange={(e) => setServer(e.target.value)} />
          <label className="text-xs text-muted" htmlFor="login-assets" style={{ display: 'block', marginTop: 8 }}>Asset address (ORB skins)</label>
          <input id="login-assets" className="input" value={assets} onChange={(e) => setAssets(e.target.value)} />
        </details>}
        {error && <p role="alert" className="text-danger text-sm">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {pairingAvailable && <button className="btn btn-ghost" type="button" onClick={() => setShowPairing(true)}>First launch: pair with a code</button>}
      </div>
    </form>
  </div>;
}

function ProjectPicker({ list, onPick }) {
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>Select a website</h1>
    <p className="text-secondary" style={{ marginBottom: 16 }}>This account owns more than one website. Choose the one whose ORB this station manages.</p>
    {list.map((item) => <button key={item.id} type="button" className="card" style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', color: 'var(--color-text)' }} onClick={() => onPick(item.id)}>
      <strong>{item.name}</strong>
      <div className="text-secondary text-sm">{item.domain}</div>
    </button>)}
  </div>;
}

// Pages with a real panel in this build. Every other page is Pending in every edition.
const BUILT_PANELS = {
  docking: (project) => <DockingBay project={project} />,
  seo: (project) => <SeoSearchIntelligence project={project} />,
  diagnostics: (project) => <Diagnostics project={project} />,
  tools: (project) => <ToolsPermissions project={project} />,
  overview: (project) => <Overview project={project} />,
  speech: (project) => <SpeechListening project={project} />,
};

function PageContent({ activePanel, project }) {
  const entitlements = useEntitlements();
  const build = BUILT_PANELS[activePanel];
  const { state, decision } = entitlements.page(activePanel, { built: Boolean(build) });
  if (state === 'restricted') return <RestrictedPage pageId={activePanel} decision={decision} />;
  if (state === 'available' && build) return build(project);
  return <PendingPage pageId={activePanel} {...PENDING[activePanel]} />;
}

export default function App() {
  const [signedIn, setSignedIn] = useState(Boolean(connection.token()));
  if (!connection.paired && !DEVELOPMENT_BUILD) return <NotPaired />;
  return <EntitlementsProvider signedIn={signedIn}>
    <Station signedIn={signedIn} setSignedIn={setSignedIn} />
  </EntitlementsProvider>;
}

function Station({ signedIn, setSignedIn }) {
  const [service, setService] = useState({ status: 'offline', detail: '' });
  const [activePanel, setActivePanel] = useState('docking');
  const [projectList, setProjectList] = useState(null);
  const [projectId, setProjectId] = useState(connection.projectId());
  const [projectError, setProjectError] = useState('');

  useEffect(() => subscribeServiceStatus(setService), []);
  useEffect(() => onSignedOut(() => { setSignedIn(false); setProjectList(null); }), []);

  const loadProjects = useCallback(async () => {
    try {
      if (!connection.contract()) await discoverContract();
      const list = await projectApi.list();
      setProjectList(Array.isArray(list) ? list : []);
      setProjectError('');
      if (Array.isArray(list)) {
        const stillOwned = list.some((item) => item.id === connection.projectId());
        if (!stillOwned) {
          const only = list.length === 1 ? list[0].id : '';
          connection.setProjectId(only);
          setProjectId(only);
        }
      }
    } catch (reason) {
      setProjectError(reason?.message || 'Websites could not be loaded.');
    }
  }, []);

  useEffect(() => {
    if (!signedIn || projectList !== null) return undefined;
    void loadProjects();
    // The station can open before Orb Weaver is up; keep trying until the list arrives.
    const timer = window.setInterval(loadProjects, 5000);
    return () => window.clearInterval(timer);
  }, [signedIn, loadProjects, projectList]);

  async function signOut() {
    try { await auth.logout(); } catch { /* the local session is cleared either way */ }
    connection.setProjectId('');
    setProjectId(''); setProjectList(null); setSignedIn(false);
  }

  if (!signedIn) return <Login onSignedIn={() => setSignedIn(true)} />;

  const project = projectList?.find((item) => item.id === projectId) || null;
  let content;
  if (!projectList) {
    content = <div className="p-6">
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>Connecting</h1>
      <p className={projectError ? 'text-warning' : 'text-secondary'}>{projectError || 'Loading your website from its ORB host…'}</p>
    </div>;
  } else if (projectList.length === 0) {
    content = <div className="p-6">
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>No website on this account</h1>
      <p className="text-secondary">The website host reports no website for this owner account.</p>
    </div>;
  } else if (!project) {
    content = <ProjectPicker list={projectList} onPick={(id) => { connection.setProjectId(id); setProjectId(id); }} />;
  } else {
    content = <PageContent activePanel={activePanel} project={project} />;
  }

  return <Layout activePanel={activePanel} onNavigate={setActivePanel} service={service} project={project} onSignOut={signOut}>
    {content}
  </Layout>;
}
