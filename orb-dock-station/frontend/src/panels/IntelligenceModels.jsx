import React, { useState, useEffect } from 'react';
import { intelligence } from '../services/api';
import { Zap } from 'lucide-react';

export default function IntelligenceModels({ profileId }) {
  const [config, setConfig] = useState(null);
  const [gateway, setGateway] = useState(null);

  useEffect(() => { if (profileId) load(); }, [profileId]);

  async function load() {
    const [c, g] = await Promise.all([
      intelligence.get(profileId),
      intelligence.gatewayHealth(),
    ]);
    setConfig(c);
    setGateway(g);
  }

  async function toggleLane(name) {
    const lanes = config.lanes.map(l => 
      l.name === name ? { ...l, healthy: !l.healthy } : l
    );
    await intelligence.update(profileId, { ...config, lanes });
    setConfig({ ...config, lanes });
  }

  if (!config) return <div className="p-6 text-secondary">Select a profile first.</div>;

  return (
    <div className="p-6" style={{ maxWidth: 900 }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>Intelligence & Models</h1>
      <p className="text-secondary mb-6">Inference gateway lanes and provider health.</p>

      <div className="flex flex-col gap-4">
        <div className="card">
          <div className="card-title mb-4">Model Lanes</div>
          <div className="flex flex-col gap-2">
            {config.lanes.map(lane => (
              <div key={lane.name} className="flex items-center gap-3 p-3 rounded-md" style={{ background: 'var(--color-surface-raised)' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: lane.healthy ? 'var(--color-success)' : 'var(--color-danger)' }} />
                <div style={{ flex: 1 }}>
                  <div className="text-sm font-medium flex items-center gap-2">
                    {lane.name}
                    {lane.local && <span className="badge" style={{ background: 'var(--color-success)', color: 'white' }}>Local</span>}
                  </div>
                  <div className="text-xs text-muted">{lane.provider} &bull; {lane.endpoint}</div>
                </div>
                <div className="text-xs text-secondary" style={{ minWidth: 80, textAlign: 'right' }}>
                  {lane.cost_per_1k === 0 ? 'Free' : `$${lane.cost_per_1k}/1K`}
                </div>
                <button className="btn btn-ghost text-xs" onClick={() => toggleLane(lane.name)}>
                  {lane.healthy ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {gateway && (
          <div className="card">
            <div className="card-title mb-4">Gateway Status</div>
            <div className="flex items-center gap-2 text-sm">
              <Zap size={16} className="text-accent" />
              Active lane: <strong>{gateway.active_lane}</strong>
              <span className="text-secondary">({gateway.routing_status})</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
