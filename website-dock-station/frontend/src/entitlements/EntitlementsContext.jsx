import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, entitlements as entitlementApi } from '../services/api';
import { TIER } from '../tier';
import registry from './capabilities.v1.json';
import { PAGES, TIER_ORDER } from './pages';

// The website's server is the authority on what this Dock may do. The Dock reads the
// entitlement manifest and adapts what it shows; every protected request is still
// checked on the server, so nothing shown here can grant access.
//
// Manifest states:
//   loading      first request not answered yet
//   reported     the host returned an orbs-entitlements/1 manifest
//   unsupported  the host has no entitlement endpoint (older Orb Weaver host)
//   unreachable  the request failed; the last reported manifest is kept if there is one

const REFRESH_MS = 60000;
const Context = createContext(null);

function emptyState() {
  return { status: 'loading', manifest: null, error: '', checkedAt: null };
}

export function EntitlementsProvider({ signedIn, children }) {
  const [state, setState] = useState(emptyState);

  const refresh = useCallback(async () => {
    try {
      const manifest = await entitlementApi.get();
      if (manifest?.format !== 'orbs-entitlements/1') {
        setState({ status: 'unsupported', manifest: null, error: 'The host did not return an ORBS entitlement manifest.', checkedAt: new Date().toISOString() });
        return;
      }
      setState({ status: 'reported', manifest, error: '', checkedAt: new Date().toISOString() });
    } catch (reason) {
      if (reason instanceof ApiError && reason.notAvailable) {
        setState({ status: 'unsupported', manifest: null, error: 'This ORB host does not report entitlements yet.', checkedAt: new Date().toISOString() });
        return;
      }
      if (reason instanceof ApiError && reason.status === 401) return;
      setState((previous) => ({
        status: previous.manifest ? 'reported' : 'unreachable',
        manifest: previous.manifest,
        error: reason?.message || 'Entitlements could not be loaded.',
        checkedAt: previous.checkedAt,
      }));
    }
  }, []);

  useEffect(() => {
    if (!signedIn) { setState(emptyState()); return undefined; }
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [signedIn, refresh]);

  const value = useMemo(() => buildModel(state, refresh), [state, refresh]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function buildModel(state, refresh) {
  const manifest = state.manifest;
  const reported = Boolean(manifest);
  const license = manifest?.license || null;
  const licensedTier = manifest?.tier || null;

  /**
   * The decision for one capability.
   *   allowed     implemented and licensed on the server
   *   reason      available | pending | restricted | license | unknown
   * When the host reports no manifest, the Dock does not guess: it returns 'unknown'
   * and leaves the decision to the server's response.
   */
  function capability(name) {
    const spec = registry.capabilities[name];
    if (!spec) return { name, allowed: false, reason: 'pending', requiredTier: null, safety: false };
    if (!reported) return { name, allowed: null, reason: 'unknown', requiredTier: spec.tier, safety: spec.safety };
    const entry = manifest.capabilities?.[name];
    if (!entry || !entry.implemented) return { name, allowed: false, reason: 'pending', requiredTier: spec.tier, safety: spec.safety };
    if (entry.licensed) return { name, allowed: true, reason: 'available', requiredTier: spec.tier, safety: spec.safety };
    return {
      name,
      allowed: false,
      reason: entry.basis === 'no_valid_license' ? 'license' : 'restricted',
      requiredTier: spec.tier,
      safety: spec.safety,
    };
  }

  /**
   * Page state (Tier Specification, section 7). Built pages are those the Dock has a
   * real panel for; every other page is Pending in every edition until it is built.
   * `unavailable` (licensed but failing) is shown by the page itself from live results.
   */
  function page(pageId, { built }) {
    const spec = PAGES[pageId];
    const decision = capability(spec.capability);
    if (!built) return { state: 'pending', decision };
    if (decision.reason === 'pending') return { state: 'pending', decision };
    if (decision.reason === 'restricted' || decision.reason === 'license') return { state: 'restricted', decision };
    return { state: 'available', decision };
  }

  const presentationTier = licensedTier || (reported ? null : TIER);
  return {
    status: state.status,
    error: state.error,
    checkedAt: state.checkedAt,
    manifest,
    license,
    licensedTier,
    presentationTier,
    registry,
    tierRank: (tier) => TIER_ORDER.indexOf(tier),
    capability,
    page,
    refresh,
  };
}

export function useEntitlements() {
  const value = useContext(Context);
  if (!value) throw new Error('useEntitlements must be used inside EntitlementsProvider.');
  return value;
}
