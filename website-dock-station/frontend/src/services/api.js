// ORBS Website Dock Station — website host API client.
//
// The Dock Station owns presentation and authenticated owner requests only. The paired
// website's host owns the ORB's configuration, presence, Site World, governance,
// entitlements and evidence. Values shown in the station are always what the host returned.
//
// Routing is decided by the contract the host declares at GET /api/dock/contract, never
// by its hostname. Shipped installations talk only to the website named in their stamped
// deployment profile (services/deployment.js).

import {
  DEVELOPMENT_BUILD, LEGACY_DEVELOPMENT_CONTRACT, PAIRED, PROFILE, SUPPORTED_CONTRACTS,
} from './deployment';

const SERVER_KEY = 'website_dock.dev_server';
const ASSET_KEY = 'website_dock.dev_assets';
const TOKEN_KEY = 'website_dock.session_token';
const PROJECT_KEY = 'website_dock.project_id';
const CONTRACT_KEY = 'website_dock.contract';

const DEVELOPMENT_SERVER = import.meta.env.VITE_ORBS_DEV_SERVER || 'http://127.0.0.1:16600';
const DEVELOPMENT_ASSETS = import.meta.env.VITE_ORBS_DEV_ASSETS || 'http://127.0.0.1:16610';
const REQUEST_TIMEOUT_MS = 15000;

function readLocal(key, fallback = '') {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function writeLocal(key, value) {
  try {
    if (value === null || value === undefined || value === '') window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* storage unavailable: the value lasts for this window only */ }
}
function trimSlash(value) { return String(value || '').trim().replace(/\/+$/, ''); }

// Saved session values are scoped to the website they belong to, so a token or project
// from one host can never be sent to another.
function scoped(key) { return `${key}@${connection.server()}`; }

export const connection = {
  paired: PAIRED,
  profile: PAIRED ? PROFILE : null,
  /** The website host. Fixed by the deployment profile; editable only in development builds. */
  server: () => (PAIRED ? PROFILE.origin : trimSlash(readLocal(SERVER_KEY, DEVELOPMENT_SERVER))),
  assets: () => (PAIRED ? PROFILE.assetOrigin : trimSlash(readLocal(ASSET_KEY, DEVELOPMENT_ASSETS))),
  setServer: (value) => { if (!PAIRED && DEVELOPMENT_BUILD) writeLocal(SERVER_KEY, trimSlash(value)); },
  setAssets: (value) => { if (!PAIRED && DEVELOPMENT_BUILD) writeLocal(ASSET_KEY, trimSlash(value)); },
  token: () => readLocal(scoped(TOKEN_KEY)),
  setToken: (value) => writeLocal(scoped(TOKEN_KEY), value),
  projectId: () => readLocal(scoped(PROJECT_KEY)),
  setProjectId: (value) => writeLocal(scoped(PROJECT_KEY), value),
  contract: () => readLocal(scoped(CONTRACT_KEY)),
};

/**
 * Ask the host which contract it speaks and which website it is. A paired installation
 * refuses a host whose site ID differs from its profile. Development builds may also
 * reach Orb Weaver's own development host, which predates the contract.
 */
export async function discoverContract() {
  let declared = null;
  try {
    declared = await request('/api/dock/contract', { auth: false, timeoutMs: 10000 });
  } catch (reason) {
    if (reason instanceof ApiError && reason.notAvailable && DEVELOPMENT_BUILD && !PAIRED) {
      writeLocal(scoped(CONTRACT_KEY), LEGACY_DEVELOPMENT_CONTRACT);
      return { contract: LEGACY_DEVELOPMENT_CONTRACT, site_id: null };
    }
    if (reason instanceof ApiError && reason.notAvailable) {
      throw new ApiError(`${connection.server()} does not provide the ORBS website host contract.`, { status: reason.status, path: '/api/dock/contract' });
    }
    throw reason;
  }
  if (!declared || !SUPPORTED_CONTRACTS.includes(declared.contract)) {
    throw new ApiError(`The website host speaks ${declared?.contract || 'an unknown contract'}, which this Dock Station does not support.`, { status: 409 });
  }
  if (PAIRED && declared.site_id !== PROFILE.siteId) {
    throw new ApiError(`This Dock Station is paired with ${PROFILE.siteId}, but ${connection.server()} identifies as ${declared.site_id}. Refusing to connect.`, { status: 409 });
  }
  writeLocal(scoped(CONTRACT_KEY), declared.contract);
  return declared;
}

function onContractHost() { return connection.contract() !== LEGACY_DEVELOPMENT_CONTRACT; }
function hostPath(legacyPath, contractPath) { return onContractHost() ? contractPath : legacyPath; }

/** Absolute URL for an Orb Weaver public asset path such as /orb-skins/tuxorb.png. */
export function assetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${connection.assets()}/${String(path).replace(/^\/+/, '')}`;
}

// ---- Service status --------------------------------------------------------
// 'connected' after a successful request, 'stale' after a failure that follows
// a success (screens keep last-known values and say so), 'offline' when no
// request has succeeded, 'signed_out' when the session is rejected.
let serviceStatus = { status: 'offline', at: null, detail: '' };
const statusListeners = new Set();
function setStatus(status, detail = '') {
  serviceStatus = { status, at: new Date().toISOString(), detail };
  statusListeners.forEach((listener) => { try { listener(serviceStatus); } catch { /* listener errors stay local */ } });
}
export function subscribeServiceStatus(listener) {
  statusListeners.add(listener);
  listener(serviceStatus);
  return () => statusListeners.delete(listener);
}

const signOutListeners = new Set();
export function onSignedOut(listener) {
  signOutListeners.add(listener);
  return () => signOutListeners.delete(listener);
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = '', body = null, path = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
    this.path = path;
  }
  /** True when the server answered but has no such endpoint (feature not on this server). */
  get notAvailable() { return this.status === 404 || this.status === 405; }
  get unreachable() { return this.status === 0; }
}

function errorMessage(body, fallback) {
  if (!body) return fallback;
  if (typeof body === 'string') return body;
  if (typeof body.detail === 'string') return body.detail;
  if (Array.isArray(body.detail)) return body.detail.map((item) => item.msg || JSON.stringify(item)).join('; ');
  return fallback;
}

export async function request(path, { method = 'GET', body, auth = true, timeoutMs = REQUEST_TIMEOUT_MS, signal, responseType = 'json' } = {}) {
  const headers = { Accept: responseType === 'blob' ? 'audio/wav' : 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = connection.token();
  if (auth) {
    if (!token) throw new ApiError('Sign in required.', { status: 401, path });
    headers.Authorization = `Bearer ${token}`;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let cancelledByCaller = false;
  const onCallerAbort = () => { cancelledByCaller = true; controller.abort(); };
  if (signal) {
    if (signal.aborted) onCallerAbort();
    else signal.addEventListener('abort', onCallerAbort, { once: true });
  }
  let response;
  try {
    response = await fetch(`${connection.server()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (reason) {
    if (cancelledByCaller) throw new ApiError('Cancelled.', { status: -1, code: 'cancelled', path });
    const timedOut = reason?.name === 'AbortError';
    const message = timedOut
      ? `The website host did not answer within ${Math.round(timeoutMs / 1000)} seconds.`
      : `The website host is unreachable at ${connection.server()}.`;
    setStatus(serviceStatus.at && serviceStatus.status !== 'offline' ? 'stale' : 'offline', message);
    throw new ApiError(message, { status: 0, path });
  } finally {
    window.clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onCallerAbort);
  }

  if (response.ok && responseType === 'blob') {
    setStatus('connected');
    return response.blob();
  }
  let payload = null;
  const text = await response.text();
  if (text) {
    try { payload = JSON.parse(text); } catch { payload = text; }
  }

  if (response.status === 401 && auth) {
    connection.setToken('');
    setStatus('signed_out', 'The owner session ended. Sign in again.');
    signOutListeners.forEach((listener) => { try { listener(); } catch { /* ignore */ } });
    throw new ApiError('The owner session ended. Sign in again.', { status: 401, body: payload, path });
  }
  if (!response.ok) {
    // The server answered, so the connection itself is live.
    setStatus('connected');
    throw new ApiError(errorMessage(payload, `The selected ORB host returned HTTP ${response.status}.`), {
      status: response.status,
      code: payload?.code || '',
      body: payload,
      path,
    });
  }
  setStatus('connected');
  return payload;
}

// ---- Website host contract (orbs-website-host/1) and Orb Weaver development host ----

export const pairing = {
  /**
   * First launch: prove the one-time pairing code from the deployment package and set the
   * owner's password. The website burns the code and stores only hashes.
   */
  async complete(pairingCode, email, password) {
    const result = await request('/api/dock/pairing/complete', { method: 'POST', body: { pairing_code: pairingCode, email, password }, auth: false });
    if (!result?.token) throw new ApiError('The website did not issue a session.', { status: 500 });
    connection.setToken(result.token);
    return result.user || null;
  },
};

export const auth = {
  async login(email, password) {
    const result = await request(hostPath('/api/auth/login', '/api/dock/auth/login'), { method: 'POST', body: { email, password }, auth: false });
    if (!result?.token) throw new ApiError('The selected ORB host did not issue a session.', { status: 500 });
    connection.setToken(result.token);
    return result.user || result.customer || null;
  },
  me: () => request(hostPath('/api/auth/me', '/api/dock/auth/me')),
  async logout() {
    try { await request(hostPath('/api/auth/logout', '/api/dock/auth/logout'), { method: 'POST' }); }
    finally { connection.setToken(''); setStatus('signed_out'); }
  },
};

export const runtime = {
  /** Every tool the website's ORB runtime has, with separate states (orbs-runtime-capabilities/1). */
  capabilities: () => request('/api/dock/runtime/capabilities'),
  /** Services the ORB depends on, with measured readiness (orbs-runtime-services/1). */
  services: () => request('/api/dock/runtime/services'),
};

export const tools = {
  /** Turn one tool on or off for the live ORB; the website enforces it on the next turn. */
  setEnabled: (toolId, enabled, reason) => request(`/api/dock/tools/${encodeURIComponent(toolId)}/permission`, { method: 'POST', body: { enabled, reason } }),
  /** Per-action receipts: admitted, refused, browser result (orbs-tool-audit/1). */
  audit: (limit = 100) => request(`/api/dock/tools/audit?limit=${encodeURIComponent(limit)}`),
};

export const devices = {
  /** Visitor input device policy and camera observation setting (orbs-device-policy/1). */
  policy: () => request('/api/dock/devices/policy'),
  setPolicy: (policy, reason) => request('/api/dock/devices/policy', { method: 'PUT', body: { ...policy, reason } }),
};

export const acoustic = {
  /** Acoustic profile: canonical sound events, selected sound, volume, packages (orbs-acoustic-profile/1). */
  profile: () => request('/api/dock/acoustic/profile'),
  setEvent: (eventId, change, reason) => request(`/api/dock/acoustic/events/${encodeURIComponent(eventId)}`, { method: 'PUT', body: { ...change, reason } }),
  previewUrl: (soundId) => `/api/dock/acoustic/sounds/${encodeURIComponent(soundId)}/preview`,
};

export const license = {
  /** Install a signed ORBS license on the website (safety capability: always allowed to the owner). */
  install: (document) => request('/api/dock/license', { method: 'POST', body: { license: document } }),
};

export const entitlements = {
  /**
   * The website's authoritative entitlement manifest (orbs-entitlements/1): licensed
   * tier, license state and every capability's implemented / licensed state. Hosts
   * without the endpoint answer 404 and the station shows the tier as not reported.
   */
  get: () => request('/api/dock/entitlements'),
};

export const projects = {
  list: () => request(hostPath('/api/projects', '/api/dock/projects')),
  get: (projectId) => request(hostPath(`/api/projects/${encodeURIComponent(projectId)}`, `/api/dock/projects/${encodeURIComponent(projectId)}`)),
};

export const dock = {
  /** Draft configuration, publication, compile preview, locked doctrine, latest crawl, skins. */
  get: (projectId) => request(hostPath(`/api/projects/${encodeURIComponent(projectId)}/orb-dock`, `/api/dock/projects/${encodeURIComponent(projectId)}/orb-dock`)),
  /**
   * Presence: whether the deployed ORB is docked (withdrawn from the live site
   * for maintenance) or deployed (live for visitors). Requires the Orb Weaver
   * presence addition; older servers answer 404 and the station says so.
   */
  presence: (projectId) => request(hostPath(`/api/projects/${encodeURIComponent(projectId)}/orb-dock/presence`, `/api/dock/projects/${encodeURIComponent(projectId)}/orb-dock/presence`)),
  setPresence: (projectId, state, reason) => request(
    hostPath(`/api/projects/${encodeURIComponent(projectId)}/orb-dock/presence`, `/api/dock/projects/${encodeURIComponent(projectId)}/orb-dock/presence`),
    { method: 'POST', body: { state, reason } },
  ),
};

/** Absolute URL for a path served by the Orb Weaver API (for example a TTS audio URL). */
export function serverUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${connection.server()}/${String(path).replace(/^\/+/, '')}`;
}

export const orb = {
  diagnosticSpeech: (path, signal) => request(path, { responseType: 'blob', signal }),
  /**
   * One turn with the live Website ORB runtime, as the signed-in owner.
   * This is the same governed path visitors use (/api/orb/website-text); the
   * reply text is exactly what the ORB would speak on the website.
   */
  websiteText: ({ projectId, targetUrl, transcript, synthesizeTts, signal }) => request(hostPath('/api/orb/website-text', '/api/dock/orb/website-text'), {
    method: 'POST',
    body: { transcript, project_id: projectId, target_url: targetUrl || undefined, synthesize_tts: Boolean(synthesizeTts) },
    timeoutMs: 120000,
    signal,
  }),
  /** Published capability declarations of the Website ORB runtime. */
  capabilities: async () => {
    const result = await request(hostPath('/api/orb/capabilities', '/api/dock/orb/capabilities'), { auth: onContractHost() });
    if (!onContractHost()) return result;
    return { ...result, host: 'contract', local_llm: result.intelligence, local_tts: result.voice?.tts, voice: result.voice };
  },
  /** Site World artifact diagnostics for a domain. */
  siteWorldDiagnostics: (domain) => request(hostPath(`/api/orb/site-world-diagnostics?domain=${encodeURIComponent(domain)}`, `/api/dock/orb/site-world-diagnostics?domain=${encodeURIComponent(domain)}`), { auth: onContractHost() }),
  /**
   * Exercises the live path: cognition, speech synthesis, speech recognition, Site World,
   * pointer and governance. This warms models and synthesizes a probe, so it is run only
   * on the owner's request, never on a timer.
   */
  startupReadiness: ({ siteId, targetUrl }) => request(hostPath('/api/orb/startup-readiness', '/api/dock/orb/startup-readiness'), {
    method: 'POST',
    body: onContractHost() ? undefined : { site_id: siteId, target_url: targetUrl },
    auth: onContractHost(),
    timeoutMs: 180000,
  }),
};
