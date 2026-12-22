import React from 'react';
import { Lock } from 'lucide-react';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { PAGES, TIER_MOTTO, TIER_NAME, TIER_ORDER } from '../entitlements/pages';

function licenseSentence(license) {
  if (!license) return 'This website has not reported a license.';
  return license.message || 'This website has no valid ORBS license.';
}

/** Why a capability is unavailable, in one sentence, from the server's manifest. */
export function restrictionText(decision, entitlements) {
  if (decision.reason === 'license') {
    return `${licenseSentence(entitlements.license)} Only safety controls work until a valid license is installed.`;
  }
  if (decision.reason === 'restricted') {
    const current = TIER_NAME[entitlements.licensedTier] || 'its current';
    return `Included from the ${TIER_NAME[decision.requiredTier]} edition. This website is licensed for ${current}.`;
  }
  if (decision.reason === 'pending') return 'Not available on this website yet.';
  return '';
}

/**
 * Shows children when the server reports the capability as available, or when the host
 * reports no manifest (the server still decides each request). Otherwise shows why not.
 */
export function Gate({ capability, feature, children }) {
  const entitlements = useEntitlements();
  const decision = entitlements.capability(capability);
  if (decision.allowed !== false) return children;
  return <div className="card restricted-card" role="note">
    <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
      <Lock size={16} aria-hidden="true" />
      <strong>{feature}</strong>
      {decision.requiredTier && <span className="badge">{TIER_NAME[decision.requiredTier]}</span>}
    </div>
    <p className="text-secondary text-sm">{restrictionText(decision, entitlements)}</p>
  </div>;
}

/** A whole page outside this website's edition: what each edition includes, no values. */
export function RestrictedPage({ pageId, decision }) {
  const entitlements = useEntitlements();
  const page = PAGES[pageId];
  const current = entitlements.licensedTier;
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>{page.title}</h1>
    <div className="card restricted-card" role="status" style={{ marginBottom: 16 }}>
      <div className="flex justify-between items-center">
        <strong className="flex items-center gap-2"><Lock size={16} aria-hidden="true" /> Restricted</strong>
        {decision.requiredTier && <span className="badge">{TIER_NAME[decision.requiredTier]} edition</span>}
      </div>
      <p className="text-secondary text-sm" style={{ marginTop: 6 }}>{restrictionText(decision, entitlements)}</p>
    </div>
    <div className="tier-compare">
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
    </div>
    <p className="text-xs text-muted" style={{ marginTop: 12 }}>Edition upgrades are applied to this website in place. The ORB's identity, knowledge, configuration and history are kept.</p>
  </div>;
}
