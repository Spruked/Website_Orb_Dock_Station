import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck, ShieldOff, History } from 'lucide-react';
import { ApiError, runtime, tools as toolsApi } from '../services/api';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { Gate } from '../components/Restricted';
import PanelStatus from '../components/PanelStatus';

// Tools & Permissions. What the website's ORB runtime can actually do, the owner's switch
// for each tool, and the receipts of what was done. The website enforces every switch:
// a tool that is off is not offered to the ORB's reasoning and is refused if invoked.
// Switching a tool on never grants an action by itself; each action is still admitted
// (or refused) by the runtime and recorded below.

const STATE_ORDER = ['defined', 'implemented', 'licensed', 'configured', 'reachable', 'ready', 'enabled'];
const STATE_LABEL = {
  defined: 'Defined', implemented: 'Implemented', licensed: 'Licensed', configured: 'Configured',
  reachable: 'Reachable', ready: 'Ready', enabled: 'Enabled',
};
const RISK_LABEL = { read: 'Reads public state', guide: 'Guides the page', listen: 'Uses the microphone', unclassified: 'Not classified' };

function StateChips({ states }) {
  return <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
    {STATE_ORDER.map((key) => {
      const value = states?.[key];
      const cls = value === true ? 'state-yes' : value === false ? 'state-no' : 'state-unknown';
      const title = value === true ? 'Yes' : value === false ? 'No' : 'Not measured';
      return <span key={key} className={`state-chip ${cls}`} title={`${STATE_LABEL[key]}: ${title}`}>{STATE_LABEL[key]}</span>;
    })}
  </div>;
}

function when(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function ToolSwitch({ tool, canChange, onChanged }) {
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enabled = Boolean(tool.states?.enabled);

  async function apply() {
    setBusy(true); setError('');
    try {
      await toolsApi.setEnabled(tool.id, !enabled, reason.trim());
      setOpen(false); setReason('');
      await onChanged();
    } catch (reason_) {
      setError(reason_?.message || 'The website did not apply the change.');
    } finally {
      setBusy(false);
    }
  }

  if (!canChange) return null;
  if (!open) {
    return <button type="button" className={enabled ? 'btn btn-secondary' : 'btn btn-primary'} onClick={() => setOpen(true)}>
      {enabled ? <><ShieldOff size={14} /> Turn off</> : <><ShieldCheck size={14} /> Turn on</>}
    </button>;
  }
  return <div className="flex flex-col gap-2" style={{ minWidth: 260 }}>
    <input className="input" autoFocus maxLength={300} placeholder={enabled ? 'Reason for turning it off' : 'Reason for turning it on'}
      value={reason} onChange={(event) => setReason(event.target.value)} aria-label={`Reason for changing ${tool.id}`} />
    <div className="flex gap-2">
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setOpen(false); setError(''); }}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={busy || reason.trim().length < 3} onClick={apply}>
        {busy ? 'Applying…' : enabled ? 'Turn off now' : 'Turn on now'}
      </button>
    </div>
    {error && <p role="alert" className="text-danger text-sm">{error}</p>}
  </div>;
}

function AuditTable() {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setEntries((await toolsApi.audit(100)).entries || []); setError(''); }
    catch (reason) { setError(reason?.message || 'The audit could not be loaded.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return <div className="card" style={{ marginTop: 16 }}>
    <div className="flex justify-between items-center" style={{ marginBottom: 8 }}>
      <h3 className="flex items-center gap-2"><History size={16} aria-hidden="true" /> Action receipts</h3>
      <button type="button" className="btn btn-ghost" onClick={() => { void load(); }}><RefreshCw size={14} /> Refresh</button>
    </div>
    <p className="text-xs text-muted" style={{ marginBottom: 8 }}>Each tool request the runtime admitted or refused, the browser's reported result, and owner changes. Visitor-typed text is never stored here.</p>
    {error && <p role="alert" className="text-warning text-sm">{error}</p>}
    {entries && entries.length === 0 && <p className="text-muted text-sm">No tool activity recorded yet.</p>}
    {entries && entries.length > 0 && <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead><tr><th>When</th><th>Tool</th><th>Event</th><th>Result</th><th>From</th><th>Detail</th></tr></thead>
        <tbody>
          {entries.map((entry, index) => <tr key={`${entry.at}-${entry.request_id || index}`}>
            <td className="text-xs">{when(entry.at)}</td>
            <td className="mono text-xs">{entry.tool}</td>
            <td className="text-xs">{entry.event.replace(/_/g, ' ')}</td>
            <td className="text-xs">{entry.status}</td>
            <td className="text-xs">{entry.origin || '—'}</td>
            <td className="text-xs text-secondary">{entry.detail || (entry.arguments && Object.keys(entry.arguments).length ? JSON.stringify(entry.arguments) : '')}</td>
          </tr>)}
        </tbody>
      </table>
    </div>}
  </div>;
}

export default function ToolsPermissions({ project }) {
  const entitlements = useEntitlements();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notProvided, setNotProvided] = useState(false);
  const canChange = entitlements.capability('permissions.revoke').allowed !== false;

  const load = useCallback(async () => {
    try {
      const result = await runtime.capabilities();
      setData(result); setError(''); setNotProvided(false);
    } catch (reason) {
      if (reason instanceof ApiError && reason.notAvailable) setNotProvided(true);
      else setError(reason?.message || 'Capabilities could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const groups = useMemo(() => {
    const byCategory = new Map();
    for (const tool of data?.tools || []) {
      const list = byCategory.get(tool.category) || [];
      list.push(tool); byCategory.set(tool.category, list);
    }
    return [...byCategory.entries()];
  }, [data]);

  const enabledCount = (data?.tools || []).filter((tool) => tool.states?.enabled).length;

  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>Tools & Permissions</h1>
    <p className="text-secondary" style={{ marginBottom: 16 }}>
      What the {project?.domain || 'website'} ORB can actually do, and under what authority. A switch only allows the ORB to consider a tool; each use is still admitted or refused by the website's runtime and recorded below.
    </p>

    {notProvided
      ? <div className="card" role="status"><strong>Pending</strong><p className="text-secondary text-sm" style={{ marginTop: 6 }}>This website does not report its runtime capabilities yet (GET /api/dock/runtime/capabilities).</p></div>
      : <PanelStatus hasData={Boolean(data)} loading={loading} error={error} unavailableText="The website has not reported its tools.">
        {data && <>
          <div className="flex justify-between items-center" style={{ marginBottom: 12 }}>
            <span className="text-sm text-secondary">{data.tools.length} tools · {enabledCount} on · measured {when(data.measured_at)}</span>
            <button type="button" className="btn btn-ghost" onClick={() => { void load(); }}><RefreshCw size={14} /> Refresh</button>
          </div>
          {groups.map(([category, list]) => <div key={category} className="card" style={{ marginBottom: 12 }}>
            <h3 style={{ marginBottom: 8 }}>{category}</h3>
            {list.map((tool) => <div key={tool.id} className="tool-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                  <strong className="mono" style={{ fontSize: 13 }}>{tool.id}</strong>
                  <span className={`badge ${tool.states?.enabled ? '' : 'badge-warning'}`}>{tool.states?.enabled ? 'On' : 'Off'}</span>
                  <span className="text-xs text-muted">{RISK_LABEL[tool.risk] || tool.risk} · runs in the {tool.execution === 'browser' ? 'visitor\'s browser' : 'website runtime'}{tool.requires_visitor_consent ? ' · needs the visitor\'s consent' : ''}</span>
                </div>
                <p className="text-secondary text-sm" style={{ margin: '4px 0' }}>{tool.description}</p>
                <StateChips states={tool.states} />
                <p className="text-xs text-muted" style={{ marginTop: 4 }}>
                  {tool.last_action ? `Last action: ${tool.last_action.event.replace(/_/g, ' ')} · ${tool.last_action.status} · ${when(tool.last_action.at)}` : 'No action recorded yet.'}
                  {tool.owner_setting ? ` · Owner: ${tool.owner_setting.reason} (${when(tool.owner_setting.changed_at)})` : ''}
                </p>
              </div>
              <ToolSwitch tool={tool} canChange={canChange} onChanged={load} />
            </div>)}
          </div>)}
        </>}
      </PanelStatus>}

    <Gate capability="permissions.audit" feature="Action receipts (audit history)">
      {!notProvided && <AuditTable />}
    </Gate>
  </div>;
}
