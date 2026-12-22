// What each Dock page offers in each edition (Tier Specification Rev 0.2, sections 3 and 4).
// `capability` is the capability that opens the page at all. `features` are the parts
// of a page that need more than the page's own capability; each is gated separately.
// This file only describes; the website server decides (GET /api/dock/entitlements).

export const TIER_ORDER = ['basic', 'enhanced', 'platinum'];
export const TIER_NAME = { basic: 'Basic', enhanced: 'Enhanced', platinum: 'Platinum' };
export const TIER_MOTTO = { basic: 'Operate', enhanced: 'Optimize', platinum: 'Master' };

export const PAGES = {
  docking: {
    title: 'ORB Docking Bay',
    capability: 'orb.status',
    offers: {
      basic: ['Dock and deploy', 'Connection status', 'Off-peak docking advisory'],
      enhanced: ['Same as Basic'],
      platinum: ['Same as Basic'],
    },
  },
  overview: {
    title: 'Overview',
    capability: 'orb.status',
    offers: {
      basic: ['Website identity', 'ORB status', 'Knowledge synchronization', 'Service availability'],
      enhanced: ['Expanded operating summary'],
      platinum: ['Full operating summary'],
    },
  },
  learning: {
    title: 'Learning & Development',
    capability: 'knowledge.read',
    offers: {
      enhanced: ['Read-only knowledge inventory', 'Learning status', 'Synchronization history'],
      platinum: ['Knowledge management', 'Knowledge corrections', 'Controlled learning configuration', 'Synchronization controls'],
    },
  },
  speech: {
    title: 'Speech & Listening',
    capability: 'orb.status',
    offers: {
      basic: ['Volume and mute', 'Microphone permission status', 'Voice test'],
      enhanced: ['Voice selection from licensed voices', 'Speech configuration', 'Listening behavior'],
      platinum: ['Same as Enhanced'],
    },
  },
  intelligence: {
    title: 'Intelligence & Models',
    capability: 'models.read',
    offers: {
      enhanced: ['Read-only provider and model information', 'Provider status', 'Performance'],
      platinum: ['Approved model and provider selection', 'Inference configuration', 'Performance analysis'],
    },
  },
  tools: {
    title: 'Tools & Permissions',
    capability: 'permissions.view',
    offers: {
      basic: ['View active permissions', 'Revoke or disable any capability'],
      enhanced: ['Configure approved tools within the licensed set'],
      platinum: ['Advanced permission configuration', 'Capability management', 'Audit history'],
    },
  },
  visitors: {
    title: 'Visitor Interactions',
    capability: 'orb.status',
    offers: {
      basic: ['Interaction counts', 'Engagement summary'],
      enhanced: ['Detailed interaction history', 'Engagement analysis'],
      platinum: ['Same as Enhanced'],
    },
  },
  statistics: {
    title: 'Statistics & Conversions',
    capability: 'orb.status',
    offers: {
      basic: ['Essential visitor, engagement and conversion figures'],
      enhanced: ['Owner review of QA transcripts', 'Conversion funnels', 'Visitor intent', 'Interaction trends'],
      platinum: ['Advanced attribution', 'Conversation quality analysis', 'Conversion intelligence', 'Reporting'],
    },
  },
  seo: {
    title: 'SEO & Search Intelligence',
    capability: 'orb.status',
    offers: {
      basic: ['Latest scan score', 'Issue counts', 'Summary findings'],
      enhanced: ['Detailed SEO findings', 'Recommendations', 'Historical comparison'],
      platinum: ['Full SEO, AEO and GEO analysis', 'Brand visibility', 'Semantic coverage', 'Competitive intelligence'],
    },
  },
  diagnostics: {
    title: 'Diagnostics',
    capability: 'diagnostics.health',
    offers: {
      basic: ['Service health and connectivity', 'Live readiness probe with results'],
      enhanced: ['Interactive diagnostic chat', 'Fault explanations', 'Troubleshooting guidance'],
      platinum: ['Every diagnostic tab', 'Advanced telemetry', 'Dependency analysis', 'Remediation guidance'],
    },
  },
  marketplace: {
    title: 'ORBS Marketplace',
    capability: 'marketplace.browse',
    offers: {
      basic: ['Browse, buy, install and manage compatible extensions', 'Edition upgrades'],
      enhanced: ['Same as Basic'],
      platinum: ['Same as Basic'],
    },
  },
};

/** The lowest edition at which a page opens, read from the capability registry. */
export function pageMinimumTier(pageId, registry) {
  const page = PAGES[pageId];
  return registry?.capabilities?.[page?.capability]?.tier || 'basic';
}
