# ORBS Website Dock Station: Tier Specification, Rev 0.1

Pro Prime Series AI LLC · 21 December 2026
Status: approved by Bryan Spruk (tier names, transcripts in every tier, readiness probe in every tier, premium features to be built). Open items are listed in section 9.

## 1. The three tiers

| Tier | Purpose | In one line |
|---|---|---|
| **Basic** | Operate | Run the ORB, confirm it works, see how it is doing. |
| **Enhanced** | Optimize | Review conversations, troubleshoot, and tune the visitor experience. |
| **Platinum** | Master | Manage the ORB's knowledge, intelligence, permissions and search visibility. |

**What separates the tiers is depth and control.** It is never safety, quality assurance or the ability to confirm the product works. These are identical in every tier:

- Dock and Deploy
- Live readiness probe and service health
- QA transcript capture and vendor quality evaluation
- Revoking permissions and disabling the ORB
- Privacy and retention controls

Basic sees status and summaries. Enhanced can open the detail and adjust behavior within approved limits. Platinum can change what the ORB knows, which intelligence it uses, and what it is permitted to do.

## 2. One Dock per website

- Every shipped Website ORB comes with its own Dock Station. It is built for that site, installs as its own Windows application, and connects only to that site.
- Application identity per site: `com.spruked.orbs.websitedockstation.<site-id>`, with the name "ORBS Website Dock Station: <Site Name>". Docks for different sites install side by side and share no settings, sign-ins or history.
- The Dock has no server address field. The site address is fixed at build time.
- The tier is **not** fixed in the build. The Dock reads the site's entitlement manifest (section 6) on every connection and adjusts. An upgrade unlocks on the next connection without reinstalling.
- `VITE_DOCK_TIER` only sets what the Dock shows before its first successful connection. It never authorizes anything.

## 3. Page allocation

| Page | Basic | Enhanced | Platinum |
|---|---|---|---|
| ORB Docking Bay | Full | Full | Full |
| Overview | Essential | Expanded | Full |
| Learning & Development | Restricted | Read-only | Full |
| Speech & Listening | Essential | Full | Full |
| Intelligence & Models | Restricted | Read-only | Full |
| Tools & Permissions | Essential (view, revoke, disable) | Expanded | Full |
| Visitor Interactions | Summary | Full | Full |
| Statistics & Conversions | Essential | Expanded (includes owner transcript review) | Full |
| SEO & Search Intelligence | Summary | Standard SEO | Full SEO, AEO and GEO |
| Diagnostics | Health and readiness probe | Plus diagnostic chat | All tabs and dependency analysis |
| ORBS Marketplace | Full | Full | Full |

All eleven pages appear in every tier. A page outside the tier shows as **Restricted** with what the upgrade includes. It is never hidden, and it never shows sample content.

## 4. What each tier includes

### Basic: Operate
- **Docking Bay:** dock, deploy, connection status, off-peak docking advisory.
- **Overview:** website identity, ORB status, knowledge synchronization, service availability.
- **Speech & Listening:** volume, mute, microphone permission status, voice test.
- **Tools & Permissions:** view active permissions; revoke or disable any capability.
- **Visitor Interactions:** interaction counts and engagement summary.
- **Statistics & Conversions:** essential visitor, engagement and conversion figures where tracking is configured.
- **SEO & Search Intelligence:** latest scan score, issue counts, summary findings.
- **Diagnostics:** service health, connectivity, and the full live readiness probe (cognition, voice synthesis, listening, Site World, governance) with results.
- **Marketplace:** browse compatible skins, extensions and upgrades.

### Enhanced: Optimize (everything in Basic, plus)
- **Learning & Development:** read-only knowledge inventory, learning status, synchronization history.
- **Speech & Listening:** voice selection from licensed voices, speech configuration, listening behavior.
- **Intelligence & Models:** read-only provider and model information, status and performance.
- **Tools & Permissions:** configure approved tools within the licensed set.
- **Visitor Interactions:** detailed interaction history and engagement analysis.
- **Statistics & Conversions:** owner review of QA transcripts, conversion funnels, visitor intent, interaction trends.
- **SEO & Search Intelligence:** detailed SEO findings, recommendations, historical comparison.
- **Diagnostics:** interactive diagnostic chat, fault explanations, troubleshooting guidance.

### Platinum: Master (everything in Enhanced, plus)
- **Learning & Development:** knowledge management, corrections, controlled learning configuration, synchronization controls.
- **Intelligence & Models:** approved model and provider selection, inference configuration, performance analysis.
- **Tools & Permissions:** advanced permission configuration, capability management, audit history.
- **Statistics & Conversions:** advanced attribution, conversation quality analysis, conversion intelligence, reporting.
- **SEO & Search Intelligence:** full SEO, AEO and GEO analysis, brand visibility, semantic coverage, competitive intelligence, history.
- **Diagnostics:** every diagnostic tab, advanced telemetry, dependency analysis, remediation guidance.

## 5. QA transcripts (every tier)

- Every conversation's text transcript (each visitor turn and the ORB's reply) is kept in every tier, for Pro Prime Series AI quality assurance. No audio is stored.
- Transcripts stay in the customer's website environment. They are kept apart from the Vault and never feed learning unless the owner approves a specific correction.
- The existing private-text guard is applied before storage: contact numbers, passwords and private records are removed.
- Visitors are told conversations are kept as text for quality review, on the ORB and in the site's privacy notice.
- Vendor QA access is explicit, logged, and governed by the retention policy.
- What varies by tier is only the owner's view: none in Basic, review in Enhanced, advanced quality analytics in Platinum.

| Capability | Basic | Enhanced | Platinum |
|---|---|---|---|
| Transcript capture | Yes | Yes | Yes |
| Automated quality evaluation | Yes | Yes | Yes |
| Authorized vendor QA access | Yes | Yes | Yes |
| Privacy and retention controls | Yes | Yes | Yes |
| Owner transcript review | — | Yes | Yes |
| Advanced QA analytics | — | — | Yes |

## 6. Server-side entitlement

The website's server is the only authority on what a site is licensed for. Installing a Platinum Dock never unlocks Platinum features on a Basic site.

**Manifest.** `GET /api/dock/entitlements` (owner sign-in required) returns:

```json
{
  "site_id": "spruked-website",
  "tier": "basic | enhanced | platinum",
  "capabilities": {
    "<capability-id>": { "licensed": true, "implemented": true, "operational": true }
  },
  "issued_at": "ISO-8601",
  "license_id": "..."
}
```

**Enforcement.** Every owner endpoint checks its capability on the server. A request outside the license returns:

```json
HTTP 403
{ "error": "tier_restricted", "capability": "<capability-id>", "required_tier": "enhanced" }
```

**Capability identifiers** (initial set; final names are fixed when each capability is built):

| Capability | Basic | Enhanced | Platinum |
|---|---|---|---|
| `orb.dock`, `orb.deploy` | Yes | Yes | Yes |
| `diagnostics.health`, `diagnostics.readiness` | Yes | Yes | Yes |
| `permissions.view`, `permissions.revoke`, `orb.disable` | Yes | Yes | Yes |
| `qa.capture`, `qa.vendor_access` | Yes | Yes | Yes |
| `diagnostics.chat` | — | Yes | Yes |
| `qa.owner_review` | — | Yes | Yes |
| `knowledge.read`, `models.read` | — | Yes | Yes |
| `voice.select`, `tools.configure` | — | Yes | Yes |
| `seo.detailed` | — | Yes | Yes |
| `knowledge.manage`, `models.configure` | — | — | Yes |
| `permissions.advanced`, `permissions.audit` | — | — | Yes |
| `analytics.advanced`, `qa.analytics` | — | — | Yes |
| `aeo.full`, `geo.full` | — | — | Yes |
| `diagnostics.advanced` | — | — | Yes |

## 7. Four page states

Before enabling anything, the Dock establishes four facts: is it **implemented**, is it **licensed**, is it **operational**, and is this operation **authorized** by governance and owner permissions. All four must hold.

| State | Meaning | Shown as |
|---|---|---|
| Available | Implemented, licensed and working | The page |
| Pending | Not built or not yet exposed by the site | "Pending" in every tier |
| Restricted | Built but outside the site's tier | What the upgrade includes |
| Unavailable | Built and licensed but failing right now | The fault and its source |

No mock statistics, simulated intelligence, dummy transcripts or non-working controls are presented as features in any state. A Platinum license never bypasses governance or permission boundaries.

## 8. Build list

Every premium feature in section 4 is to be built. Current state of the Dock (0.3.3 / 0.4.1):

| Area | Status |
|---|---|
| Docking Bay, Dock and Deploy | Working on POPS |
| Diagnostics: readiness probe, API, intelligence, voice, Site World | Working on POPS; five display fixes outstanding |
| Diagnostic chat | Working on POPS |
| SEO & Search Intelligence | Interface only, all "Not measured" |
| Overview, Learning & Development, Speech & Listening, Intelligence & Models, Tools & Permissions, Visitor Interactions, Statistics & Conversions, Marketplace | Pending |
| Entitlement manifest and 403 enforcement | Not built (Dock and every site) |
| QA transcript capture and storage | Not built (every site) |
| Per-site application identity, fixed site address | Not built |
| Spruked owner endpoints | Built in WSL by Codex; not live; owner credentials not provisioned |

Each pending page is built in two halves: the site exposes the real data or control through an owner endpoint, then the Dock presents it under the entitlement rules above.

## 9. Open items

1. **Transcript retention period:** 30 days, 90 days, or until deleted.
2. **Vendor QA access mechanism:** how Pro Prime Series AI reaches transcripts held in a customer's environment, and how that access is authorized and logged.
3. **Visitor notice wording** for the ORB and the privacy page.
4. **Where licenses are issued:** Orb Weaver at deployment, or a separate license service, and how a site's manifest is signed so it cannot be edited locally.
5. **Build order** for the pending pages.
