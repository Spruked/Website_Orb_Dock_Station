import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Camera, Volume2, Play, RotateCcw, RefreshCw, Lock } from 'lucide-react';
import { ApiError, acoustic as acousticApi, devices as devicesApi, request } from '../services/api';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { restrictionText } from '../components/Restricted';
import PanelStatus from '../components/PanelStatus';
import Field from '../components/Field';

// Speech & Listening. Two website-owned settings, both enforced by the website:
//
// Input devices (orbs-device-policy/1). Applied in each visitor's own browser, only after
// that visitor allows the microphone. Preferred input is the microphone built into the
// visitor's camera (an audio input sharing the camera's device group); the fallback is the
// browser's default microphone. Camera observation is a separate setting and is off unless
// the owner allows it AND the visitor consents. The Dock never grants browser permission.
//
// Acoustic profile (orbs-acoustic-profile/1). The ORB's sound events. Each event has a
// protected canonical sound that can always be restored; the owner may choose another
// installed sound (including marketplace packages), set its volume, or mute the event.

const MIC_PREFERENCES = {
  camera_microphone: 'Camera microphone first, then the default microphone',
  system_default: 'Default microphone only',
};
const CAMERA_OBSERVATION = {
  off: 'Off',
  visitor_consent: 'Allowed when the visitor consents',
};

function when(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function useHostResource(loader) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notProvided, setNotProvided] = useState(false);
  const load = useCallback(async () => {
    try { setData(await loader()); setError(''); setNotProvided(false); }
    catch (reason) {
      if (reason instanceof ApiError && reason.notAvailable) setNotProvided(true);
      else setError(reason?.message || 'The website did not answer.');
    } finally { setLoading(false); }
  }, [loader]);
  useEffect(() => { void load(); }, [load]);
  return { data, loading, error, notProvided, load };
}

function NotProvided({ what, route }) {
  return <div className="card" role="status"><strong>Pending</strong>
    <p className="text-secondary text-sm" style={{ marginTop: 6 }}>This website does not provide {what} yet ({route}).</p>
  </div>;
}

function DevicePolicy() {
  const entitlements = useEntitlements();
  const loader = useCallback(() => devicesApi.policy(), []);
  const { data, loading, error, notProvided, load } = useHostResource(loader);
  const [draft, setDraft] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const change = entitlements.capability('voice.select');
  const canChange = change.allowed !== false;

  useEffect(() => {
    if (data) setDraft({ microphone_preference: data.microphone?.preference, camera_observation: data.camera?.observation });
  }, [data]);

  async function save() {
    setBusy(true); setSaveError('');
    try {
      await devicesApi.setPolicy({
        microphone: { preference: draft.microphone_preference },
        camera: { observation: draft.camera_observation },
      }, reason.trim());
      setReason(''); await load();
    } catch (reason_) { setSaveError(reason_?.message || 'The website did not apply the change.'); }
    finally { setBusy(false); }
  }

  const dirty = data && draft && (draft.microphone_preference !== data.microphone?.preference || draft.camera_observation !== data.camera?.observation);

  return <div className="card" style={{ marginBottom: 16 }}>
    <h3 className="flex items-center gap-2" style={{ marginBottom: 8 }}><Mic size={16} aria-hidden="true" /> Input devices</h3>
    {notProvided ? <NotProvided what="an input device policy" route="GET /api/dock/devices/policy" />
      : <PanelStatus hasData={Boolean(data)} loading={loading} error={error} unavailableText="The website has not reported its device policy.">
        {data && draft && <>
          <label className="text-xs text-muted" htmlFor="mic-pref">Visitor microphone</label>
          <select id="mic-pref" className="input" disabled={!canChange} value={draft.microphone_preference || ''}
            onChange={(event) => setDraft({ ...draft, microphone_preference: event.target.value })}>
            {Object.entries(MIC_PREFERENCES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="text-xs text-muted" htmlFor="cam-obs" style={{ display: 'block', marginTop: 10 }}><Camera size={12} style={{ verticalAlign: '-2px' }} /> Camera observation</label>
          <select id="cam-obs" className="input" disabled={!canChange} value={draft.camera_observation || ''}
            onChange={(event) => setDraft({ ...draft, camera_observation: event.target.value })}>
            {Object.entries(CAMERA_OBSERVATION).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <p className="text-xs text-muted" style={{ marginTop: 8 }}>
            Applied in each visitor's browser after that visitor allows access. The camera microphone is the audio input that belongs to the same physical device as the camera; if there is none, or it fails, the browser's default microphone is used. This station never grants browser permission.
          </p>
          {data.measured && <div style={{ marginTop: 8 }}>
            <Field label="Visitors using the camera microphone" value={data.measured.camera_microphone_sessions} missing="Not measured" />
            <Field label="Visitors using the default microphone" value={data.measured.default_microphone_sessions} missing="Not measured" />
            <Field label="Microphone failures" value={data.measured.microphone_failures} missing="Not measured" />
            <Field label="Measured" value={when(data.measured.measured_at)} missing="Not measured" />
          </div>}
          {data.changed_at && <p className="text-xs text-muted" style={{ marginTop: 6 }}>Last changed {when(data.changed_at)}{data.reason ? ` · ${data.reason}` : ''}</p>}
          {!canChange && <p className="text-xs text-muted" style={{ marginTop: 6 }}><Lock size={12} style={{ verticalAlign: '-2px' }} /> {restrictionText(change, entitlements)}</p>}
          {canChange && dirty && <div className="flex gap-2" style={{ marginTop: 10 }}>
            <input className="input" placeholder="Reason for the change" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Reason for the device policy change" />
            <button type="button" className="btn btn-primary" disabled={busy || reason.trim().length < 3} onClick={save}>{busy ? 'Saving…' : 'Apply'}</button>
          </div>}
          {saveError && <p role="alert" className="text-danger text-sm" style={{ marginTop: 6 }}>{saveError}</p>}
        </>}
      </PanelStatus>}
  </div>;
}

function SoundEvent({ event, sounds, canSelect, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [volume, setVolume] = useState(event.volume);
  const audio = useRef(null);
  useEffect(() => { setVolume(event.volume); }, [event.volume]);

  async function apply(change, reason) {
    setBusy(true); setError('');
    try { await acousticApi.setEvent(event.id, change, reason); await onChanged(); }
    catch (reason_) { setError(reason_?.message || 'The website did not apply the change.'); }
    finally { setBusy(false); }
  }

  async function preview() {
    setError('');
    try {
      const blob = await request(acousticApi.previewUrl(event.selected_sound_id), { responseType: 'blob' });
      const url = URL.createObjectURL(blob);
      if (audio.current) { audio.current.pause(); URL.revokeObjectURL(audio.current.src); }
      const player = new Audio(url);
      player.volume = Math.max(0, Math.min(1, volume));
      audio.current = player;
      await player.play();
    } catch (reason_) { setError(reason_?.message || 'The preview could not be played.'); }
  }

  const canonical = sounds.find((sound) => sound.id === event.canonical_sound_id);
  const choices = sounds.filter((sound) => !sound.events || sound.events.includes(event.id));
  return <div className="tool-row">
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="flex items-center gap-2"><strong>{event.label}</strong>
        {!event.enabled && <span className="badge badge-warning">Muted</span>}
        {event.selected_sound_id === event.canonical_sound_id && <span className="badge">Canonical</span>}
      </div>
      <p className="text-xs text-muted" style={{ margin: '2px 0 6px' }}>{event.description || event.id} · canonical sound: {canonical?.label || event.canonical_sound_id}</p>
      <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
        <select className="input" style={{ maxWidth: 280 }} disabled={!canSelect || busy} value={event.selected_sound_id}
          aria-label={`Sound for ${event.label}`}
          onChange={(change) => { void apply({ selected_sound_id: change.target.value }, 'Sound selected in Dock Station'); }}>
          {choices.map((sound) => <option key={sound.id} value={sound.id}>{sound.label}{sound.source === 'package' ? ` (${sound.package_name || 'package'})` : ''}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted">
          <Volume2 size={12} aria-hidden="true" />
          <input type="range" min="0" max="1" step="0.05" value={volume} disabled={busy}
            aria-label={`Volume for ${event.label}`}
            onChange={(change) => setVolume(Number(change.target.value))}
            onMouseUp={() => { if (volume !== event.volume) void apply({ volume }, 'Volume set in Dock Station'); }}
            onKeyUp={() => { if (volume !== event.volume) void apply({ volume }, 'Volume set in Dock Station'); }} />
          {Math.round(volume * 100)}%
        </label>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { void preview(); }}><Play size={14} /> Preview</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { void apply({ enabled: !event.enabled }, event.enabled ? 'Muted in Dock Station' : 'Unmuted in Dock Station'); }}>
          {event.enabled ? 'Mute' : 'Unmute'}
        </button>
        {event.selected_sound_id !== event.canonical_sound_id && canSelect &&
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { void apply({ selected_sound_id: event.canonical_sound_id }, 'Restored canonical sound'); }}>
            <RotateCcw size={14} /> Restore canonical
          </button>}
      </div>
      {error && <p role="alert" className="text-danger text-sm" style={{ marginTop: 4 }}>{error}</p>}
    </div>
  </div>;
}

function AcousticProfile() {
  const entitlements = useEntitlements();
  const loader = useCallback(() => acousticApi.profile(), []);
  const { data, loading, error, notProvided, load } = useHostResource(loader);
  const select = entitlements.capability('voice.select');
  const canSelect = select.allowed !== false;
  return <div className="card">
    <div className="flex justify-between items-center" style={{ marginBottom: 8 }}>
      <h3 className="flex items-center gap-2"><Volume2 size={16} aria-hidden="true" /> Acoustic profile</h3>
      {!notProvided && <button type="button" className="btn btn-ghost" onClick={() => { void load(); }}><RefreshCw size={14} /> Refresh</button>}
    </div>
    {notProvided ? <NotProvided what="an acoustic profile" route="GET /api/dock/acoustic/profile" />
      : <PanelStatus hasData={Boolean(data)} loading={loading} error={error} unavailableText="The website has not reported its acoustic profile.">
        {data && <>
          <p className="text-xs text-muted" style={{ marginBottom: 8 }}>
            {data.events.length} sound events. Canonical sounds are protected: they cannot be removed or altered and can always be restored. Other sounds come from installed packages.
            {!canSelect ? ` Choosing a different sound: ${restrictionText(select, entitlements)}` : ''}
          </p>
          {data.events.map((event) => <SoundEvent key={event.id} event={event} sounds={data.sounds} canSelect={canSelect} onChanged={load} />)}
          {Array.isArray(data.packages) && <p className="text-xs text-muted" style={{ marginTop: 8 }}>
            Installed sound packages: {data.packages.length ? data.packages.map((pkg) => `${pkg.name} ${pkg.version}`).join(', ') : 'none (marketplace packages install here)'}
          </p>}
        </>}
      </PanelStatus>}
  </div>;
}

export default function SpeechListening({ project }) {
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>Speech & Listening</h1>
    <p className="text-secondary" style={{ marginBottom: 16 }}>
      How the {project?.domain || 'website'} ORB hears visitors and how it sounds. Settings are stored and enforced by the website; voice readiness and speech tests are under Diagnostics.
    </p>
    <DevicePolicy />
    <AcousticProfile />
  </div>;
}
