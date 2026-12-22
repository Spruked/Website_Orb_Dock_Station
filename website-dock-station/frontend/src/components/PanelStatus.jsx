import React from 'react';

// Honest state banner, carried over from the Desktop Dock Station.
// Loading / Connected / Stale (last-known values) / Offline / Unavailable.
export default function PanelStatus({ hasData, loading = false, error = '', unavailableText = '', children }) {
  const state = loading ? 'Loading' : error ? (hasData ? 'Stale' : 'Offline') : hasData ? 'Connected' : 'Unavailable';
  const detail = error
    ? `${error}${hasData ? ' Showing the last values the website returned.' : ''}`
    : hasData
      ? 'Values shown are what the website returned.'
      : (unavailableText || 'The website has not provided this information.');
  return <>
    <div className="card" role="status" style={{ marginBottom: 16, borderColor: error ? 'var(--color-warning)' : 'var(--color-border)' }}>
      <div className="flex justify-between items-center">
        <strong>{state}</strong>
        <span className="badge">{hasData ? (error ? 'Last known values' : 'Live data') : 'No data'}</span>
      </div>
      <div className="text-secondary text-sm" style={{ marginTop: 6 }}>{detail}</div>
    </div>
    {children}
  </>;
}
