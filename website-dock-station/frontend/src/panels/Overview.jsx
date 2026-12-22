import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ApiError, connection, discoverContract, dock, runtime } from '../services/api';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { TIER_NAME } from '../entitlements/pages';
import Field from '../components/Field';

// Overview: is the ORB working, on which website, under which edition, and what is measured.
// Every value is what the website reported; anything it did not report says so.

function when(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

async function attempt(loader) {
  try { return { data: await loader() }; }
  catch (reason) {
    if (reason instanceof ApiError && reason.notAvailable) return { missing: true };
    return { error: reason?.message || 'Not answered' };
  }
}

export default function Overview({ project }) {
  const entitlements = useEntitlements();
  const [state, setState] = useState(null);
  const [checkedAt, setCheckedAt] = useState(null);
  const load = useCallback(async () => {
    const [contract, presence, services, capabilities] = await Promise.all([
      attempt(() => discoverContract()),
      attempt(() => dock.presence(project.id)),
      attempt(() => runtime.services()),
      attempt(() => runtime.capabilities()),
    ]);
    setState({ contract, presence, services, capabilities });
    setCheckedAt(new Date().toISOString());
  }, [project.id]);
  useEffect(() => { void load(); }, [load]);

  const services = state?.services?.data?.services || [];
  const counts = services.reduce((acc, item) => ({ ...acc, [item.state]: (acc[item.state] || 0) + 1 }), {});
  const tools = state?.capabilities?.data?.tools || [];
  const presence = state?.presence?.data;
  const contract = state?.contract?.data;

  return <div className="p-6">
    <div className="flex justify-between items-center" style={{ marginBottom: 8 }}>
      <h1 style={{ fontSize: 24 }}>Overview</h1>
      <button type="button" className="btn btn-ghost" onClick={() => { void load(); }}><RefreshCw size={14} /> Refresh</button>
    </div>
    <p className="text-secondary" style={{ marginBottom: 16 }}>Is the ORB working, and what has the website measured. Checked {when(checkedAt) || '…'}.</p>

    <div className="overview-grid">
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>Website</h3>
        <Field label="Website" value={project.domain || project.name} />
        <Field label="ORB" value={contract?.orb_name || connection.profile?.orbName} />
        <Field label="Site ID" value={contract?.site_id} missing={state?.contract?.error || 'Not reported'} mono />
        <Field label="Host contract" value={contract?.contract} missing="Not reported" mono />
        <Field label="Owner pairing" value={contract?.pairing} missing="Not reported" />
        <Field label="Deployment" value={connection.profile?.deploymentId} missing="Development connection" mono />
      </div>
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>Presence and edition</h3>
        <Field label="Presence" value={presence?.state} missing={state?.presence?.missing ? 'Not provided by this website' : state?.presence?.error || 'Not reported'} />
        <Field label="Changed" value={when(presence?.changed_at)} missing="Not reported" />
        <Field label="Can deploy" value={typeof presence?.deployable === 'boolean' ? (presence.deployable ? 'Yes' : 'No') : ''} missing="Not reported" />
        <Field label="Edition" value={entitlements.licensedTier ? TIER_NAME[entitlements.licensedTier] : ''} missing={entitlements.manifest?.provisioned === false ? 'Licensing not provisioned' : entitlements.status === 'unsupported' ? 'Not reported' : 'No valid license'} />
      </div>
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>Services</h3>
        {state?.services?.missing ? <p className="text-muted text-sm">This website does not report its services yet.</p>
          : services.length === 0 ? <p className="text-muted text-sm">{state?.services?.error || 'Not reported'}</p>
            : <>
              <Field label="Ready (measured)" value={counts.ready || 0} />
              <Field label="Degraded or unavailable" value={(counts.degraded || 0) + (counts.unavailable || 0)} />
              <Field label="Configured, not measured" value={(counts.configured || 0) + (counts.unknown || 0)} />
              <Field label="Last readiness probe" value={when(state.services.data.last_readiness_probe)} missing="Not run since the website started" />
            </>}
      </div>
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>Tools</h3>
        {state?.capabilities?.missing ? <p className="text-muted text-sm">This website does not report its tools yet.</p>
          : tools.length === 0 ? <p className="text-muted text-sm">{state?.capabilities?.error || 'Not reported'}</p>
            : <>
              <Field label="Registered" value={tools.length} />
              <Field label="On" value={tools.filter((tool) => tool.states.enabled).length} />
              <Field label="Last action" value={(() => {
                const last = tools.map((tool) => tool.last_action).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
                return last ? `${last.tool} · ${last.status} · ${when(last.at)}` : '';
              })()} missing="None recorded" />
            </>}
      </div>
    </div>
  </div>;
}
