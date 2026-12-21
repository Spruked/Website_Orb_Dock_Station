// The tier this build presents before it first connects (Website Dock Station Tier
// Specification Rev 0.1). Tiers: basic, enhanced, platinum. "premium" is accepted as the
// former name of platinum so existing build configurations keep working.
//
// This value only selects what the station presents. It never authorizes anything: the
// website's server is the authority and reports its licensed tier and capabilities at
// GET /api/dock/entitlements (POPS today; every site from Phase 2).
const TIER_ALIASES = { premium: 'platinum' };
const TIERS = ['basic', 'enhanced', 'platinum'];
const requested = String(import.meta.env.VITE_DOCK_TIER || 'platinum').trim().toLowerCase();
const normalized = TIER_ALIASES[requested] || requested;
export const TIER = TIERS.includes(normalized) ? normalized : 'platinum';
export const TIER_LABEL = { basic: 'Basic Visitor ORBS', enhanced: 'Enhanced Website Assistant', platinum: 'Platinum' }[TIER];
