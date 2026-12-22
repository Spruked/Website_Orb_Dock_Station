import React from 'react';
import { Lock } from 'lucide-react';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { restrictionText } from '../components/Restricted';
import { TIER_NAME } from '../entitlements/pages';

// SEO & Search Intelligence — Master Specification Rev 1.1, section 4 and section 9.
// The Dock consumes Orb Weaver's existing scan results; it never runs a crawler of its own.
// Findings derived from Orb Weaver scans are kept separate from measured search-engine and
// analytics data. AEO and GEO are required additions to the Crawl/Weave reporting plan.

const SOURCE = {
  scan: 'Orb Weaver scan',
  gsc: 'Google Search Console (proposed integration)',
  ga4: 'GA4 (proposed integration)',
  external: 'External AI-visibility measurement (permission-gated)',
};

export const SEO_CATEGORIES = [
  { id: 'technical_seo', name: 'Technical SEO', scope: 'Crawlability, indexing and technical defects', sources: ['scan'] },
  { id: 'on_page_seo', name: 'On-page SEO', scope: 'Titles, descriptions, headings and content', sources: ['scan'] },
  { id: 'structured_data', name: 'Structured data', scope: 'Schema and entity representation', sources: ['scan'] },
  { id: 'search_performance', name: 'Search performance', scope: 'Impressions, clicks, CTR and ranking data', sources: ['gsc'] },
  { id: 'website_health', name: 'Website health', scope: 'Broken links, redirects and accessibility findings', sources: ['scan'] },
  { id: 'content_intelligence', name: 'Content intelligence', scope: 'Knowledge gaps, freshness and content opportunities', sources: ['scan'] },
  { id: 'aeo', name: 'AEO', scope: 'Answer Engine Optimization readiness', sources: ['scan'], required: true, capability: 'aeo.full' },
  { id: 'geo', name: 'GEO', scope: 'Generative Engine Optimization visibility', sources: ['scan', 'external'], required: true, capability: 'geo.full' },
  { id: 'brand_intelligence', name: 'Brand intelligence', scope: 'Brand representation and discoverability', sources: ['scan'], capability: 'aeo.full' },
  { id: 'traffic_intelligence', name: 'Traffic intelligence', scope: 'Search, referral and other acquisition sources', sources: ['ga4'] },
];

// Editions: Basic shows the summary, Enhanced adds detailed SEO findings (seo.detailed),
// Platinum adds full AEO, GEO and brand intelligence (aeo.full, geo.full).
function EditionStatus({ item, entitlements }) {
  const decision = entitlements.capability(item.capability || 'seo.detailed');
  if (item.capability && decision.allowed === false && decision.reason !== 'pending') {
    return <span className="text-muted" title={restrictionText(decision, entitlements)}>
      <Lock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} aria-hidden="true" />{TIER_NAME[decision.requiredTier]} edition
    </span>;
  }
  return <span className="text-muted">Not measured</span>;
}

export default function SeoSearchIntelligence({ project }) {
  const entitlements = useEntitlements();
  const detailed = entitlements.capability('seo.detailed');
  return <div className="p-6">
    <h1 style={{ fontSize: 24, marginBottom: 8 }}>SEO & Search Intelligence</h1>
    <p className="text-secondary" style={{ marginBottom: 16 }}>
      What search engines and answer engines can find and understand about {project?.domain || 'the website'}, from Orb Weaver's scans and authorized search and analytics data.
    </p>

    <div className="card" role="status" style={{ marginBottom: 16 }}>
      <div className="flex justify-between items-center">
        <strong>Tracking set up · not yet connected</strong>
        <span className="badge">No data</span>
      </div>
      <p className="text-secondary text-sm" style={{ marginTop: 6 }}>
        All ten categories are tracked here. Each shows "Not measured" until its source is connected in a later step. Nothing is estimated or filled in.
      </p>
    </div>

    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ background: 'var(--color-surface-raised)', textAlign: 'left' }}>
            <th style={{ padding: '10px 14px' }}>Category</th>
            <th style={{ padding: '10px 14px' }}>Reporting scope</th>
            <th style={{ padding: '10px 14px' }}>Source</th>
            <th style={{ padding: '10px 14px' }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {SEO_CATEGORIES.map((item) => <tr key={item.id} style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
            <td style={{ padding: '10px 14px', fontWeight: 600 }}>
              {item.name}
              {item.required && <span className="badge badge-draft" style={{ marginLeft: 8 }}>Required addition</span>}
            </td>
            <td style={{ padding: '10px 14px' }} className="text-secondary">{item.scope}</td>
            <td style={{ padding: '10px 14px' }} className="text-secondary">{item.sources.map((source) => SOURCE[source]).join(' · ')}</td>
            <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}><EditionStatus item={item} entitlements={entitlements} /></td>
          </tr>)}
        </tbody>
      </table>
    </div>

    {detailed.allowed === false && detailed.reason !== 'pending' && <p className="text-xs text-muted" style={{ marginTop: 8 }}>
      This website shows the summary view. {restrictionText(detailed, entitlements)} Detailed findings, recommendations and history are included from Enhanced.
    </p>}

    <div className="card" style={{ marginTop: 16 }}>
      <h3 style={{ marginBottom: 8 }}>Reporting rules</h3>
      <ul style={{ paddingLeft: 18 }} className="text-secondary text-sm">
        <li>Findings from Orb Weaver's scans are labelled as scan findings and kept separate from measured search-engine and analytics data.</li>
        <li>AEO and GEO checks cover answer readiness, entity clarity, citation and source readiness, and measured AI visibility where external access is permitted.</li>
        <li>Observed AI rankings are never claimed from on-site signals alone.</li>
        <li>Google Search Console and GA4 are proposed authorized integrations. Their connectivity and available data must be verified before anything is shown.</li>
      </ul>
      <p className="text-xs text-muted" style={{ marginTop: 10 }}>Source: ORBS Master Design & Development Specification, Revision 1.1, sections 4 and 9.</p>
    </div>
  </div>;
}
