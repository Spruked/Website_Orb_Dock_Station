import React, { useState, useEffect } from 'react';
import { appearance } from '../services/api';
import { Lock } from 'lucide-react';

export default function AppearanceMotion({ profileId }) {
  const [config, setConfig] = useState(null);

  useEffect(() => { if (profileId) load(); }, [profileId]);

  async function load() {
    const data = await appearance.get(profileId);
    setConfig(data);
  }

  async function save(patch) {
    const updated = { ...config, ...patch };
    await appearance.update(profileId, updated);
    setConfig(updated);
  }

  if (!config) return <div className="p-6 text-secondary">Select a profile first.</div>;

  return (
    <div className="p-6" style={{ maxWidth: 900 }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>Appearance & Motion</h1>
      <p className="text-secondary mb-6">Visual presentation and pointer motion doctrine.</p>

      <div className="flex flex-col gap-4">
        <div className="card">
          <div className="card-title mb-4">Skin</div>
          <div className="flex items-center gap-3 p-3 rounded-md" style={{ background: 'var(--color-surface-raised)' }}>
            <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'white' }}>
              ORB
            </div>
            <div>
              <div className="text-sm font-medium">{config.skin}</div>
              <div className="text-xs text-muted">Factory fallback &mdash; immutable</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title mb-4">Speed Doctrine</div>
          <div className="flex flex-col gap-2">
            {[
              { name: 'glide', desc: 'Default smooth motion. Used always unless visitor signals urgency or runtime failure.' },
              { name: 'brisk', desc: 'Faster motion. Only on explicit visitor urgency signal.' },
              { name: 'urgent', desc: 'Rapid motion. Only on genuine runtime failure requiring attention.' },
            ].map(d => (
              <div key={d.name} className="flex items-center gap-3 p-3 rounded-md" style={{ background: 'var(--color-surface-raised)' }}>
                <Lock size={14} className="text-accent" />
                <div>
                  <div className="text-sm font-medium" style={{ textTransform: 'capitalize' }}>{d.name}</div>
                  <div className="text-xs text-muted">{d.desc}</div>
                </div>
                <span className="badge badge-locked" style={{ marginLeft: 'auto' }}>Doctrine</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Clumsy Motion Pack</div>
            <div 
              className={`toggle ${config.clumsy_motion_enabled ? 'active' : ''}`}
              onClick={() => save({ clumsy_motion_enabled: !config.clumsy_motion_enabled })}
            />
          </div>
          <div className="text-xs text-muted mt-2">
            Auto-suppresses on Checkout/Payment/Signature/Confirmation/destructive controls.
          </div>
          {config.clumsy_motion_enabled && (
            <div className="mt-3">
              <label className="text-xs text-muted">Intensity</label>
              <input 
                type="range" min={0} max={1} step={0.1}
                value={config.clumsy_intensity}
                onChange={e => save({ clumsy_intensity: parseFloat(e.target.value) })}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
