// The runtime configuration this build presents. One Website Dock Station codebase,
// three configurations (Master Specification Rev 1.1, section 1). The orbsweaver.com
// ORB is Premium. Final tier naming (Premium / Platinum) is open item B10.
//
// This value only selects what the station presents. Tier entitlements must be enforced
// by Orb Weaver's backend and runtime; Orb Weaver does not report or enforce a tier yet.
export const TIER = (import.meta.env.VITE_DOCK_TIER || 'premium').toLowerCase();
export const TIER_LABEL = { basic: 'Basic Visitor ORBS', enhanced: 'Enhanced Website Assistant', premium: 'Premium' }[TIER] || 'Premium';
