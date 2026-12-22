# ORBS Website Dock Station: Implementation Status

Updated 22 December 2026. Version 0.4.0 on `main` of this repository. The server-side work is on
`dock-phase-1-entitlements` in `POPS_website` and `Orb_Weaver` and is not merged. No installer has
been built from this work, and no live installation has been changed.

**This is a development milestone, not a finished product.** The product is ready for
acceptance only when every row below is Implemented and Verified.

Status words: **Implemented and verified** (built, and tested against a real host),
**Implemented** (built and unit-tested, not yet run end to end), **Not started**,
**Blocked** (waiting on something outside this repository).

## 0. Current priority order (22 December 2026)

Immediate objective: CALI on spruked.com with real, authorized tools that she can discover and
use within her governance and permission boundaries. Work proceeds in this order:

1. Spruked Dock connectivity and owner sign-in (email or username and a password).
2. Dock/deploy lifecycle and visitor-route enforcement while docked.
3. Runtime capability registry.
4. MCP server connections and governed tool adapters.
5. Functional Tools & Permissions page.
6. Camera and microphone configuration: the camera's microphone preferred, the system default
   microphone as fallback.
7. Site World retrieval, browser observation and verified pointer guidance.
8. Configurable acoustic profiles: the seven canonical sound assets preserved; future
   marketplace sound packages supported.
9. Live diagnostics for all of the above.

Still approved and tracked, not displaced: Orb Weaver manufacturing and combined installation,
marketplace and extension installation, edition upgrades, and the remaining Dock pages.
Reference for 3 to 9: "Website ORBS Configuration Architecture Upgrade Proposal" (Codex,
22 Dec 2026): capability states Defined, Implemented, Licensed, Configured, Reachable, Ready,
Enabled, Admitted, Verified kept separate; the Dock never issues execution permits.

## 0.1 Progress on the current priorities

| Priority | Status |
|---|---|
| 1. Spruked connectivity and owner sign-in | Contract written (`docs/orbs-website-host-v1.md`). Owner signs in with email or username and a password; no pairing code (removed at Bryan's direction, Dec 22 2026). Verified on POPS. Spruked host additions are Codex's. |
| 2. Lifecycle and docked refusal | POPS: `deployable` implemented and verified. Docked refusal of public routes not built on either host yet. |
| 3. Runtime capability registry | POPS: `GET /api/dock/runtime/capabilities` and `GET /api/dock/runtime/services` implemented and tested; separate states, nulls where unmeasured. Spruked: Codex. |
| 4. MCP and tool adapters | POPS already has a schema-validated website tool registry (`website-mcp-adapter.v1`); now gated by owner switches with receipts. External MCP servers: not started. |
| 5. Tools & Permissions page | Implemented and verified against POPS: tools by category, separate states, owner on/off with reason, the ORB stops offering a disabled tool, receipts. |
| 6. Camera and microphone | Contract written (camera microphone by shared device group, default fallback, camera consent separate). Dock page built; no host implements it yet, so it shows Pending. |
| 7. Site World, observation, pointer | POPS tools exist (`website.retrieve_knowledge`, `website.resolve_target`, `website.point`); governed admission beyond schema checks and owner switches not yet integrated. |
| 8. Acoustic profiles | Contract written; Dock page built (selection, volume, mute, preview, restore canonical, packages). The seven canonical sounds come from the host; no host implements it yet. |
| 9. Live diagnostics for these | Implemented: Diagnostics has Services, Tools, Devices and Sound sections reading the website's reports; verified against POPS (Services and Tools live; Devices and Sound show not connected because POPS does not provide them). |

## 1. Source baseline

| Item | Status | Notes |
|---|---|---|
| 0.3.3 client (GitHub `main`) | Baseline of this branch | |
| 0.3.4 conversation review | **Blocked** | Exists only on Bryan's machine (`/home/Spruked/projects/orbs-website-dock-station`). Must be pushed before it can be merged. Nothing on this branch removes it; the merge adds it alongside the entitlement work. |
| Premium renamed Platinum | Implemented | `premium` still accepted. |
| July 2.0.0 `orb-dock-station` | Retired | Removed from `main`; preserved unchanged in history at commit `659cb08`. Simulated diagnostics. |

## 2. Customer-agnostic routing and owner sign-in

| Item | Status | Notes |
|---|---|---|
| Hostname-based route selection removed | Implemented and verified | Routes follow the contract the host declares at `GET /api/dock/contract`. No customer name, domain or site ID remains in application code or the base Tauri config. |
| POPS connection controls removed from sign-in | Implemented and verified | Shipped builds have no host field. Development builds show a clearly labelled development host field. |
| Deployment profile (`orbs-deployment-profile/1`) | Implemented and verified | Stamped by `packaging/stamp-deployment.mjs`; build with `npm run build:deployment`. |
| Per-installation identity | Implemented | The stamp writes a Tauri overlay: application ID, product and window name, and a security policy allowing only that website. Three stamped test installers were cross-built on Linux and installed side by side under Wine. Not yet built or run on Windows. |
| Shortcut, window and tray labelled with the assigned ORB | Implemented | `orb_name`, or `dock_label` / `--label`. Shortcuts verified under Wine: three installs, reinstall, uninstall, a name already in use. Window and tray labels compile but have not been seen running on Windows. |
| Unpaired production build refuses to connect | Implemented | Shows "This Dock Station is not paired". |
| Paired Dock refuses another website | Implemented and verified | A Dock paired to `spruked-website` refused the POPS host by site ID. |
| Saved sessions scoped to their website | Implemented | Token, project and contract keys are stored per host. |
| Sign-in accepts `user` (Spruked) or `customer` | Implemented | |
| Owner login: email or username and a password | Implemented and verified (POPS) | Account written by Orb Weaver manufacturing or by `python -m backend.owner_accounts set-owner` on the server; password stored as a salted scrypt hash, never in plain text. Environment credentials keep working until an account file exists. Spruked: Codex. |
| Server-side token revocation at sign-out | Implemented (POPS) | Each session has an ID; sign-out revokes it until it would have expired. |

## 3. Orb Weaver manufacturing and combined installation

| Item | Status | Notes |
|---|---|---|
| Signed site license issuing (keygen, issue, verify) | Implemented | `Orb_Weaver/backend/app/licensing`. 12 tests. |
| Dock installer stamping from a deployment profile | Implemented and verified | `packaging/stamp-deployment.mjs` verifies the manufactured profile's signature; shipped stamps refuse unsigned profiles. |
| Manufacturing pipeline producing one package | Partly implemented | Orb Weaver's existing `manufacture_website_orb` already compiles Site World, pointers and the A Priori vault into the runtime package and orbpack. It now also issues, when given `credentials`, the signed Dock profile, the edition license, the verification key and the owner account into the package (tested through the real pipeline; the plain password is written nowhere). Not yet: building the Dock installer inside the pipeline, and the standard port set. |
| Standard port set for the shipped runtime | Blocked | Needs a read-only port inventory on Bryan's machine. |

## 4. Editions, signed entitlements and enforcement

| Item | Status | Notes |
|---|---|---|
| Capability registry v1 (identical copy in Orb Weaver, POPS, Dock) | Implemented | Includes marketplace, extension and `license.install` capabilities. |
| POPS server enforcement on every owner route | Implemented and verified | 16 tests; Dock lifecycle run below. |
| POPS `GET /api/dock/entitlements` manifest | Implemented and verified | |
| Non-disruptive rollout | Implemented and verified | Until the verification key is installed, POPS is `unprovisioned`: everything it did before licensing keeps working. |
| License changes take effect without a restart | Implemented | Unit-tested. |
| Dock reads the manifest; Available / Pending / Restricted page states | Implemented and verified | Basic, Enhanced, unlicensed and unprovisioned all run against the real POPS host. |
| Spruked connection | **Blocked** | Spruked's host must add `GET /api/dock/contract` and report `deployable` in presence before the Dock can connect and redeploy. Its `/api/dock` code is not on GitHub. |
| Spruked enforcement | **Blocked** | Same. |
| Extension licenses (`orbs-extension-license/1`) | Not started | |

## 5. Dock and deploy lifecycle

| Item | Status | Notes |
|---|---|---|
| Presence reports `deployable` and its basis (POPS) | Implemented and verified | |
| Dock enables Deploy from the host's `deployable`, never from an Orb Weaver publication when the host reports it | Implemented and verified | |
| Unlicensed recovery from the Dock (install license file) | Implemented and verified | Verified: dock, blocked deploy, license installed from the Dock, deploy. |
| A bad license upload never replaces a good one | Implemented | Unit-tested. |
| Dock requires a reason before docking or deploying | Implemented | The server already required one. |
| Public routes refuse while docked (POPS visitor text, transcription, speech; Spruked query and listening) | Not started | Spruked part blocked on its code being pushed. |

Lifecycle acceptance run (real POPS host, Dock UI only), 9 of 9 checks passed:
unprovisioned dock and deploy; diagnostic chat available; unlicensed badge; dock allowed;
deploy blocked; license installed from the Dock; deploy after recovery.

## 6. Implemented capabilities versus future work

| Page | Basic / Enhanced / Platinum content | Status |
|---|---|---|
| ORB Docking Bay | Dock, deploy, license | Implemented and verified (POPS) |
| Diagnostics | Health, readiness probe, services, tools, devices, sound; chat from Enhanced | Implemented and verified (POPS). The five display defects from the 20 Dec audit are fixed: unmeasured and configured values show a neutral light, the site ID field appears only for Orb Weaver's development host, the learning warning only for that host, and API time measures the session request alone. |
| SEO & Search Intelligence | Category table; AEO, GEO, brand marked Platinum | Interface only. No scan data connected. |
| Overview | Website identity, presence, edition, services and tools summary | Implemented and verified (POPS) |
| Learning & Development | | Not started |
| Speech & Listening | Input device policy, acoustic profile | Implemented in the Dock; no host provides the routes yet (Spruked: Codex) |
| Intelligence & Models | | Not started |
| Tools & Permissions | Tool registry, owner grants, execution receipts | Implemented and verified (POPS) |
| Visitor Interactions | | Not started |
| Statistics & Conversions | QA transcripts, conversation review (0.3.4) | Transcript capture not started; review blocked on 0.3.4 |
| ORBS Marketplace | Catalog, install, permissions, update, rollback | Not started |
| Extension framework | Package format, installer, registry, permission broker, audit | Not started |

## 7. Dependencies outside this repository

1. Push Dock 0.3.4 (conversation review) to GitHub.
2. Push Spruked's `/api/dock` implementation to GitHub.
3. Read-only port inventory on Bryan's machine.
4. Decide how tool extensions run (separate processes, recommended, or WebAssembly).
5. Decide where the marketplace catalog service is hosted.
6. Generate the Pro Prime signing key on Bryan's machine before any license is issued for a live site.
