import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Square, Copy, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { orb, serverUrl, ApiError, connection } from '../services/api';
import { LEGACY_DEVELOPMENT_CONTRACT } from '../services/deployment';

// ORB Diagnostic Chat — Website ORBS.
// Follows the Desktop Dock's Admin Diagnostic Chat: it sits at the bottom of Diagnostics,
// the ORB answers in text and voice whether docked or deployed, and the reply text here is
// exactly what the ORB speaks (the same text its speech bubble shows on the website).
//
// Each turn goes through Orb Weaver's live Website ORB runtime (/api/orb/website-text) as the
// signed-in owner, so what you see is what the runtime really produced. Nothing is simulated.

const MAX_CHARS = 1000; // Orb Weaver accepts up to 1,000 characters per turn.

function storageKey(projectId) { return `website_dock.diagnostic_chat.${projectId}`; }
function loadTranscript(projectId) {
  try { return JSON.parse(window.sessionStorage.getItem(storageKey(projectId)) || '[]'); } catch { return []; }
}
function saveTranscript(projectId, messages) {
  try { window.sessionStorage.setItem(storageKey(projectId), JSON.stringify(messages)); } catch { /* this window only */ }
}
function time(value) {
  const parsed = Date.parse(value || '');
  return Number.isNaN(parsed) ? 'Time unavailable' : new Date(parsed).toLocaleTimeString();
}
async function writeClipboard(text) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  const area = document.createElement('textarea');
  area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
  document.body.appendChild(area); area.select();
  const copied = document.execCommand('copy'); area.remove();
  if (!copied) throw new Error('Clipboard access is unavailable here.');
}

// What the runtime reported about a reply, in plain words. Absent fields are omitted, never guessed.
function replyFacts(reply) {
  const facts = [];
  if (reply.llm_source) facts.push(`answered by ${reply.llm_source}`);
  if (reply.source_lane) facts.push(`lane ${reply.source_lane}`);
  if (reply.answer_state) facts.push(`answer ${reply.answer_state}`);
  if (typeof reply.confidence === 'number') facts.push(`confidence ${reply.confidence.toFixed(2)}`);
  if (Array.isArray(reply.evidence_ids)) facts.push(`${reply.evidence_ids.length} evidence record${reply.evidence_ids.length === 1 ? '' : 's'}`);
  if (reply.escalation_used) facts.push(`escalation ${reply.escalation_used}`);
  return facts;
}
function speechFact(reply, spoken) {
  if (!spoken) return 'speech not requested';
  if (reply.tts_error) return `not spoken: ${reply.tts_error}`;
  if (!reply.tts_audio_url) return 'not spoken: no audio returned';
  const voice = [reply.tts_provider, reply.tts_voice].filter(Boolean).join(' · ');
  return `spoken${voice ? ` by ${voice}` : ''}${reply.tts_fallback_used ? ' (fallback voice)' : ''}`;
}

function releasePlayback(playback) {
  playback?.controller.abort();
  playback?.player?.pause();
  if (playback?.objectUrl) URL.revokeObjectURL(playback.objectUrl);
}

export default function DiagnosticChat({ project, context }) {
  const projectId = project?.id;
  const [messages, setMessages] = useState(() => loadTranscript(projectId));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [speak, setSpeak] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const abort = useRef(null);
  const audio = useRef(null);
  const downloadedSpeech = useRef(new Map());
  const transcriptEnd = useRef(null);

  useEffect(() => { setMessages(loadTranscript(projectId)); }, [projectId]);
  useEffect(() => { saveTranscript(projectId, messages); }, [projectId, messages]);
  useEffect(() => { transcriptEnd.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy]);
  useEffect(() => () => {
    abort.current?.abort();
    const previous = audio.current;
    audio.current = null;
    releasePlayback(previous);
    downloadedSpeech.current.clear();
  }, [projectId]);

  function stopPlayback() {
    const previous = audio.current;
    audio.current = null;
    releasePlayback(previous);
    setPlaying(false);
  }

  async function play(url) {
    stopPlayback();
    setError('');
    const playback = { controller: new AbortController(), player: null, objectUrl: '' };
    audio.current = playback;
    setPlaying(true);
    try {
      let source = serverUrl(url);
      if (/^\/api\/dock\/orb\/speech\/[a-f0-9]+$/i.test(url)) {
        const bytes = downloadedSpeech.current.get(url) || await orb.diagnosticSpeech(url, playback.controller.signal);
        if (audio.current !== playback) return;
        downloadedSpeech.current.set(url, bytes);
        playback.objectUrl = URL.createObjectURL(bytes);
        source = playback.objectUrl;
      }
      const player = new Audio(source);
      playback.player = player;
      player.onended = () => { if (audio.current === playback) stopPlayback(); };
      player.onerror = () => {
        if (audio.current !== playback) return;
        stopPlayback();
        setError('The Dock could not play the ORB\'s reply audio.');
      };
      await player.play();
    } catch (reason) {
      if (audio.current !== playback) return;
      stopPlayback();
      setError(reason?.message || 'The Dock could not play the ORB’s reply.');
    }
  }

  async function send(event) {
    event?.preventDefault();
    const text = input.trim();
    if (!text || busy || !projectId) return;
    setInput(''); setError(''); setBusy(true);
    const sentAt = new Date().toISOString();
    setMessages((current) => [...current, { role: 'owner', text, at: sentAt, context: context?.label || '', contextAt: context?.capturedAt || '' }]);
    const started = performance.now();
    abort.current = new AbortController();
    try {
      const reply = await orb.websiteText({
        projectId,
        targetUrl: project.primary_url || (project.domain ? `https://${project.domain}` : undefined),
        transcript: text,
        synthesizeTts: speak,
        signal: abort.current.signal,
      });
      const elapsedMs = Math.round(performance.now() - started);
      const entry = {
        role: 'orb',
        text: reply?.spoken_output || '',
        at: new Date().toISOString(),
        elapsedMs,
        facts: replyFacts(reply || {}),
        speech: speechFact(reply || {}, speak),
        audioUrl: reply?.tts_audio_url || '',
      };
      if (!entry.text) entry.empty = true;
      setMessages((current) => [...current, entry]);
      if (speak && reply?.tts_audio_url) void play(reply.tts_audio_url);
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'cancelled') setError('Cancelled before the ORB answered.');
      else setError(reason?.message || 'The ORB did not answer.');
      setMessages((current) => [...current, { role: 'system', text: reason?.message || 'No answer.', at: new Date().toISOString() }]);
    } finally {
      abort.current = null;
      setBusy(false);
    }
  }

  async function copyBrief() {
    const header = `ORB diagnostic conversation · ${project?.domain || project?.name || ''} · exported ${new Date().toLocaleString()}`;
    const body = messages.map((item) => {
      const who = item.role === 'owner' ? 'Owner' : item.role === 'orb' ? 'ORB' : 'System';
      const meta = item.role === 'orb' ? `\n[${[...(item.facts || []), item.speech, `${item.elapsedMs} ms`].filter(Boolean).join(' · ')}]` : '';
      const ctx = item.context ? `\n[context: ${item.context}${item.contextAt ? ` captured ${time(item.contextAt)}` : ''}]` : '';
      return `${who} (${time(item.at)})\n${item.text}${meta}${ctx}`;
    }).join('\n\n');
    try { await writeClipboard(`${header}\n\n${body || 'No conversation yet.'}`); }
    catch (reason) { setError(String(reason?.message || reason)); }
  }

  function clearConversation() {
    abort.current?.abort();
    stopPlayback();
    downloadedSpeech.current.clear();
    setMessages([]);
    setError('');
  }

  return <section className="card diagnostics-chat" aria-label="ORB Diagnostic Chat">
    <div className="card-header">
      <div>
        <h2 className="card-title">ORB Diagnostic Chat</h2>
        <div className="text-xs text-muted" style={{ marginTop: 4 }}>
          Owner only · the ORB answers in text and voice, docked or deployed · reply text is exactly what the ORB speaks · execution off
        </div>
      </div>
      <div className="flex gap-2 items-center">
        <button type="button" className="btn btn-ghost" aria-pressed={speak} onClick={() => { setSpeak((value) => !value); if (speak) stopPlayback(); }}>
          {speak ? <><Volume2 size={14} /> Speak replies: on</> : <><VolumeX size={14} /> Speak replies: off</>}
        </button>
        {playing && <button type="button" className="btn btn-ghost" onClick={stopPlayback}><Square size={14} /> Stop voice</button>}
        <button type="button" className="btn btn-ghost" onClick={() => void copyBrief()} disabled={!messages.length}><Copy size={14} /> Export / copy brief</button>
        <button type="button" className="btn btn-ghost" onClick={clearConversation} disabled={!messages.length && !busy}><Trash2 size={14} /> Clear</button>
        <button type="button" className="btn btn-ghost" aria-expanded={!collapsed} onClick={() => setCollapsed((value) => !value)}>
          {collapsed ? <><ChevronDown size={14} /> Expand</> : <><ChevronUp size={14} /> Collapse</>}
        </button>
      </div>
    </div>

    {!collapsed && <>
      <div className="diagnostics-chat-context">
        Context: {context?.label || 'none selected'}{context?.capturedAt ? `, captured ${time(context.capturedAt)}` : ''} · Website: {project?.domain || 'none'} · Runtime: the website's live ORB answer path
      </div>
      {connection.contract() === LEGACY_DEVELOPMENT_CONTRACT && <p className="text-xs text-warning" style={{ margin: '8px 0' }}>
        Orb Weaver's development host records these owner turns the same way it records visitor turns (as learning candidates). An owner-diagnostic mode that keeps them out of learning is on the Orb Weaver revision list.
      </p>}
      <div className="diagnostics-chat-transcript" aria-live="polite">
        {!messages.length && <div className="text-secondary">Ask the ORB anything a visitor might ask, or ask what it knows about the website.</div>}
        {messages.map((item, index) => <div key={`${item.at}-${index}`} className={`diagnostics-chat-message diagnostics-chat-${item.role === 'orb' ? 'cali' : item.role}`}>
          <div className="flex justify-between items-center text-xs text-muted">
            <span>{item.role === 'owner' ? 'Owner' : item.role === 'orb' ? 'ORB' : 'System'} · {time(item.at)}{item.role === 'orb' && item.elapsedMs ? ` · ${item.elapsedMs} ms` : ''}</span>
            {item.role === 'orb' && <span className="flex gap-2">
              {item.audioUrl && <button type="button" className="btn btn-ghost" onClick={() => void play(item.audioUrl)}>Replay voice</button>}
              <button type="button" className="btn btn-ghost" onClick={() => void writeClipboard(item.text).catch((reason) => setError(String(reason)))}>Copy</button>
            </span>}
          </div>
          <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{item.empty ? <em className="text-muted">The runtime returned no spoken text.</em> : item.text}</div>
          {item.role === 'orb' && <div className="text-xs text-muted" style={{ marginTop: 6 }}>{[...(item.facts || []), item.speech].join(' · ')}</div>}
          {item.role === 'owner' && item.context && <div className="text-xs text-muted" style={{ marginTop: 6 }}>Context: {item.context}{item.contextAt ? ` · ${time(item.contextAt)}` : ''}</div>}
        </div>)}
        {busy && <div className="text-secondary">The ORB is answering…</div>}
        <div ref={transcriptEnd} />
      </div>
      {error && <div role="alert" className="text-warning" style={{ margin: '10px 0' }}>{error}</div>}
      <form onSubmit={send}>
        <textarea className="textarea" rows={4} maxLength={MAX_CHARS} value={input} disabled={busy || !projectId}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(event); } }}
          placeholder="Ask the ORB a question…" aria-label="Message to the ORB" />
        <div className="flex justify-between items-center" style={{ marginTop: 8 }}>
          <span className="text-xs text-muted">Enter to send · Shift+Enter for a new line · {input.length}/{MAX_CHARS.toLocaleString()} characters</span>
          <div className="flex gap-2">
            {busy && <button type="button" className="btn btn-ghost" onClick={() => abort.current?.abort()}>Cancel</button>}
            <button type="submit" className="btn btn-primary" disabled={busy || !input.trim() || !projectId}>Send</button>
          </div>
        </div>
      </form>
    </>}
  </section>;
}
