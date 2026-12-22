import React from 'react';
import {
  Radio, LayoutDashboard, Brain, Volume2, Cpu, Wrench, Users,
  BarChart3, Search, Activity, Store, ChevronRight, LogOut, Lock,
} from 'lucide-react';
import brandLogo from '../assets/pro-prime-series-logo.png';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { TIER_NAME } from '../entitlements/pages';
import { connection } from '../services/api';

// Pages with a real panel in this build; must match BUILT_PANELS in App.jsx.
const BUILT = new Set(['docking', 'overview', 'seo', 'diagnostics', 'tools', 'speech']);

function EditionBadge() {
  const entitlements = useEntitlements();
  if (entitlements.status === 'reported') {
    if (entitlements.licensedTier) {
      return <span className="badge badge-platinum" title={`Licensed edition reported by this website${entitlements.license?.license_id ? ` · ${entitlements.license.license_id}` : ''}`}>{TIER_NAME[entitlements.licensedTier]}</span>;
    }
    if (entitlements.manifest?.provisioned === false) return <span className="badge" title={entitlements.license?.message || ''}>Licensing not provisioned</span>;
    return <span className="badge badge-warning" title={entitlements.license?.message || ''}>Unlicensed</span>;
  }
  if (entitlements.status === 'loading') return <span className="badge">Checking license</span>;
  return <span className="badge" title={entitlements.error}>{TIER_NAME[entitlements.presentationTier] || 'Edition'} · not reported</span>;
}

// Website Dock Station navigation — Master Specification Rev 1.1, section 4.
// Removed from the Desktop Dock: Camera & Sensors, Appearance & Motion, Live Test.
// Conversations is replaced by Visitor Interactions.
export const NAV_ITEMS = [
  { id: 'docking', label: 'ORB Docking Bay', icon: Radio },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'learning', label: 'Learning & Development', icon: Brain },
  { id: 'speech', label: 'Speech & Listening', icon: Volume2 },
  { id: 'intelligence', label: 'Intelligence & Models', icon: Cpu },
  { id: 'tools', label: 'Tools & Permissions', icon: Wrench },
  { id: 'visitors', label: 'Visitor Interactions', icon: Users },
  { id: 'statistics', label: 'Statistics & Conversions', icon: BarChart3 },
  { id: 'seo', label: 'SEO & Search Intelligence', icon: Search },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
  { id: 'marketplace', label: 'ORBS Marketplace', icon: Store },
];

const STATUS_TEXT = {
  connected: 'connected',
  stale: 'stale · showing last-known values',
  offline: 'offline · live actions unavailable',
  signed_out: 'signed out',
};

export default function Layout({ children, activePanel, onNavigate, service, project, onSignOut }) {
  const entitlements = useEntitlements();
  const statusColor = service.status === 'connected' ? 'var(--color-success)' : 'var(--color-warning)';
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <aside style={{ width: 260, background: 'var(--color-sidebar-bg)', borderRight: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '20px 16px', borderBottom: '1px solid var(--color-border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={brandLogo} alt="Pro Prime Series AI" width={40} height={40} style={{ borderRadius: 8 }} />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, letterSpacing: '0.02em' }}>ORBS Website Dock Station</div>
              <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{connection.profile ? `${connection.profile.dockLabel} · ` : ''}Owner Control Center</div>
            </div>
          </div>
          <div style={{ marginTop: 10, fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.1em', whiteSpace: 'nowrap', color: 'var(--color-accent-light)' }}>PRO PRIME SERIES AI LLC</div>
          <div className="flex items-center gap-2" style={{ marginTop: 8 }}>
            <span className="text-xs text-muted">Edition</span>
            <EditionBadge />
          </div>
        </div>

        <nav aria-label="Dock Station" style={{ flex: 1, padding: '12px 10px', overflowY: 'auto' }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePanel === item.id;
            const pageState = entitlements.page(item.id, { built: BUILT.has(item.id) }).state;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  padding: '9px 12px', borderRadius: 8, border: 'none',
                  background: active ? 'var(--color-accent)' : 'transparent',
                  color: active ? 'var(--color-on-accent)' : 'var(--color-text)',
                  cursor: 'pointer', fontSize: 13, fontWeight: 500, marginBottom: 2,
                  transition: 'all 0.15s', textAlign: 'left',
                }}
              >
                <Icon size={16} />
                {item.label}
                {pageState === 'restricted' && <Lock size={12} aria-label="Restricted" style={{ marginLeft: 'auto', opacity: 0.8 }} />}
                {pageState === 'pending' && <span className="nav-pending" aria-label="Pending" title="Pending">·</span>}
                {active && <ChevronRight size={14} style={{ marginLeft: pageState === 'available' ? 'auto' : 4 }} />}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--color-border-subtle)' }}>
          <div className="text-xs text-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor }} />
            {project ? `Website station · ${project.domain || project.name}` : 'Website station · no website selected'}
          </div>
          <button type="button" className="btn btn-ghost" style={{ width: '100%', fontSize: 12 }} onClick={onSignOut}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, overflow: 'auto', background: 'var(--color-bg)' }}>
        <div className="text-xs" role="status" style={{ padding: '8px 20px', borderBottom: '1px solid var(--color-border-subtle)', color: statusColor }}>
          Service status: {STATUS_TEXT[service.status] || service.status}
          {service.detail && service.status !== 'connected' ? ` · ${service.detail}` : ''}
        </div>
        {children}
      </main>
    </div>
  );
}
