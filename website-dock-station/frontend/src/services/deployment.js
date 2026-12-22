// The deployment this Dock Station installation is paired with.
//
// Orb Weaver manufactures each installation from this one source. At packaging time it
// stamps a deployment profile into the build (VITE_ORBS_DEPLOYMENT_PROFILE, written by
// packaging/stamp-deployment.mjs). The profile names the website, its ORB and the host
// contract. No customer name, domain or site ID appears anywhere in the application code.
//
// A production build without a profile is not paired and refuses to connect. A
// development build without a profile offers a development connection form instead.

export const SUPPORTED_CONTRACTS = ['orbs-website-host/1'];
// Orb Weaver's own development host predates the contract. It is reachable from
// development builds only, so no shipped installation depends on it.
export const LEGACY_DEVELOPMENT_CONTRACT = 'orb-weaver-development';

export const DEVELOPMENT_BUILD = Boolean(import.meta.env.DEV) || import.meta.env.VITE_ORBS_DEVELOPMENT === '1';

function trimSlash(value) { return String(value || '').trim().replace(/\/+$/, ''); }

function parseProfile(raw) {
  if (!raw) return null;
  try {
    const profile = JSON.parse(raw);
    const required = ['format', 'deployment_id', 'site_id', 'origin', 'contract'];
    if (profile.format !== 'orbs-deployment-profile/1' || required.some((key) => !profile[key])) {
      return { invalid: 'The stamped deployment profile is incomplete or not orbs-deployment-profile/1.' };
    }
    if (!SUPPORTED_CONTRACTS.includes(profile.contract)) {
      return { invalid: `This Dock Station does not support the ${profile.contract} contract.` };
    }
    const origin = new URL(profile.origin);
    if (origin.protocol !== 'https:' && !DEVELOPMENT_BUILD) {
      return { invalid: 'A shipped Dock Station connects to its website over HTTPS only.' };
    }
    return {
      deploymentId: profile.deployment_id,
      siteId: profile.site_id,
      origin: trimSlash(origin.origin),
      assetOrigin: trimSlash(profile.asset_origin || origin.origin),
      orbName: profile.orb_name || 'Website ORB',
      dockLabel: profile.dock_label || profile.orb_name || 'Website ORB',
      websiteName: profile.website_name || origin.hostname,
      contract: profile.contract,
    };
  } catch {
    return { invalid: 'The stamped deployment profile could not be read.' };
  }
}

export const PROFILE = parseProfile(import.meta.env.VITE_ORBS_DEPLOYMENT_PROFILE);
export const PAIRED = Boolean(PROFILE && !PROFILE.invalid);
