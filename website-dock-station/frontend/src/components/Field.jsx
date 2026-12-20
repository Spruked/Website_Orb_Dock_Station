import React from 'react';

// One labelled value. A missing value is shown as an explicit state, never as a blank or a placeholder number.
export default function Field({ label, value, missing = 'Not reported', mono = false }) {
  const present = value !== null && value !== undefined && value !== '';
  return <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '6px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
    <span className="text-secondary text-sm">{label}</span>
    <span className={present ? 'text-sm' : 'text-sm text-muted'} style={{ textAlign: 'right', fontFamily: mono && present ? 'var(--font-mono)' : undefined, wordBreak: 'break-all' }}>
      {present ? String(value) : missing}
    </span>
  </div>;
}
