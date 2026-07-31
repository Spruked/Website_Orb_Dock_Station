const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function api(path, opts = {}) {
  const token = localStorage.getItem('orb_token');
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...opts.headers,
    },
  });
  if (res.status === 401) {
    localStorage.removeItem('orb_token');
    window.location.reload();
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text);
  }
  return res.json();
}

export const auth = {
  login: (email, password) => api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
};

export const profiles = {
  list: () => api('/profiles'),
  get: (id) => api(`/profiles/${id}`),
  update: (id, data) => api(`/profiles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  publish: (id, summary) => api(`/profiles/${id}/publish`, { method: 'POST', body: JSON.stringify({ change_summary: summary }) }),
  versions: (id) => api(`/profiles/${id}/versions`),
  diff: (id) => api(`/profiles/${id}/diff`),
  restore: (id, version) => api(`/profiles/${id}/restore/${version}`, { method: 'POST' }),
};

export const speech = {
  get: (id) => api(`/speech/${id}`),
  update: (id, data) => api(`/speech/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  testGreeting: (id) => api(`/speech/${id}/test-greeting`, { method: 'POST' }),
  testTone: (id) => api(`/speech/${id}/test-tone`, { method: 'POST' }),
};

export const behavior = {
  getPersonality: (id) => api(`/behavior/${id}/personality`),
  updatePersonality: (id, data) => api(`/behavior/${id}/personality`, { method: 'PATCH', body: JSON.stringify(data) }),
  getDirectives: (id) => api(`/behavior/${id}/directives`),
  updateDirectives: (id, data) => api(`/behavior/${id}/directives`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const intelligence = {
  get: (id) => api(`/intelligence/${id}`),
  update: (id, data) => api(`/intelligence/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  gatewayHealth: () => api('/intelligence/health/gateway'),
};

export const tools = {
  get: (id) => api(`/tools/${id}`),
  update: (id, data) => api(`/tools/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const appearance = {
  get: (id) => api(`/appearance/${id}`),
  update: (id, data) => api(`/appearance/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
};

export const diagnostics = {
  health: () => api('/diagnostics/health'),
  pointer: () => api('/diagnostics/pointer'),
  recovery: () => api('/diagnostics/pointer/recovery', { method: 'POST' }),
  gateway: () => api('/diagnostics/gateway'),
  issues: () => api('/diagnostics/issues'),
};

export const statistics = {
  list: (profileId) => api(`/statistics?profile_id=${profileId}`),
  latest: (profileId) => api(`/statistics/latest?profile_id=${profileId}`),
};

export const conversations = {
  list: (profileId) => api(`/conversations?profile_id=${profileId}`),
};

export const tryItLive = {
  preview: (id) => api(`/try-it-live/${id}/preview`),
  testConversation: (id) => api(`/try-it-live/${id}/test-conversation`, { method: 'POST' }),
  testTools: (id) => api(`/try-it-live/${id}/test-tools`, { method: 'POST' }),
};
