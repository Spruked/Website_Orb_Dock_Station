import React from 'react';

// A page listed in the Master Specification whose build has not started yet.
// It states that plainly and shows the specified scope, and it shows no values.
export default function PendingPage({ title, purpose, scope = [] }) {
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>{title}</h1>
    <p className="text-secondary" style={{ marginBottom: 16 }}>{purpose}</p>
    <div className="card" role="status" style={{ marginBottom: 16 }}>
      <div className="flex justify-between items-center">
        <strong>Not built yet</strong>
        <span className="badge">Page build pending</span>
      </div>
      <p className="text-secondary text-sm" style={{ marginTop: 6 }}>
        This page is built in a later step, one page at a time. It shows no data until it is connected to Orb Weaver.
      </p>
    </div>
    {scope.length > 0 && <div className="card">
      <h3 style={{ marginBottom: 8 }}>Specified scope</h3>
      <ul style={{ paddingLeft: 18 }}>
        {scope.map((item) => <li key={item} className="text-secondary text-sm" style={{ marginBottom: 4 }}>{item}</li>)}
      </ul>
      <p className="text-xs text-muted" style={{ marginTop: 10 }}>Source: ORBS Master Design & Development Specification, Revision 1.1, section 4.</p>
    </div>}
  </div>;
}
