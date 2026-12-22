import React from 'react';
import { PAGES, TIER_MOTTO, TIER_NAME, TIER_ORDER } from '../entitlements/pages';
import { useEntitlements } from '../entitlements/EntitlementsContext';

// A page whose capability is not built or not yet exposed by this website. It is Pending
// in every edition. It says so plainly, shows what each edition will include, and shows
// no values.
export default function PendingPage({ pageId, title, purpose, scope = [] }) {
  const entitlements = useEntitlements();
  const page = PAGES[pageId] || {};
  const current = entitlements.licensedTier;
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>{title || page.title}</h1>
    {purpose && <p className="text-secondary" style={{ marginBottom: 16 }}>{purpose}</p>}
    <div className="card" role="status" style={{ marginBottom: 16 }}>
      <div className="flex justify-between items-center">
        <strong>Pending</strong>
        <span className="badge">Not built yet</span>
      </div>
      <p className="text-secondary text-sm" style={{ marginTop: 6 }}>
        This page is not connected to this website yet. It shows no data until the website provides it.
      </p>
    </div>
    {page.offers && <div className="tier-compare" style={{ marginBottom: 16 }}>
      {TIER_ORDER.map((tier) => {
        const offers = page.offers[tier];
        return <div key={tier} className={`card tier-column${tier === current ? ' tier-current' : ''}`}>
          <div className="flex justify-between items-center" style={{ marginBottom: 8 }}>
            <strong>{TIER_NAME[tier]}</strong>
            <span className="text-xs text-muted">{tier === current ? 'This website' : TIER_MOTTO[tier]}</span>
          </div>
          {offers
            ? <ul style={{ paddingLeft: 18 }}>{offers.map((item) => <li key={item} className="text-secondary text-sm" style={{ marginBottom: 4 }}>{item}</li>)}</ul>
            : <p className="text-muted text-sm">Not included</p>}
        </div>;
      })}
    </div>}
    {scope.length > 0 && <div className="card">
      <h3 style={{ marginBottom: 8 }}>Specified scope</h3>
      <ul style={{ paddingLeft: 18 }}>
        {scope.map((item) => <li key={item} className="text-secondary text-sm" style={{ marginBottom: 4 }}>{item}</li>)}
      </ul>
      <p className="text-xs text-muted" style={{ marginTop: 10 }}>Sources: ORBS Master Design & Development Specification Rev 1.1, section 4; Website Dock Station Tier Specification Rev 0.2.</p>
    </div>}
  </div>;
}
