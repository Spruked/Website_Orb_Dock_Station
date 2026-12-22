# Website host contract `orbs-website-host/1`

Every Website ORBS host implements this contract, in whatever language the website uses.
The Dock Station speaks only this contract. The website is the authority for everything
below; the Dock displays it and submits owner requests. The Dock never issues execution
permits.

Reference implementation: `Spruked/POPS_website` branch `dock-phase-1-entitlements`
(`backend/pops_dock.py`, `dock_entitlements.py`, `tool_policy.py`, `website_tools.py`).
Status of each route per host is in `IMPLEMENTATION_STATUS.md`.

Conventions:
- Owner routes require `Authorization: Bearer <token>` from `/api/dock/auth/login`.
  Missing or invalid token: `401`.
- Each owner route checks its capability on the server. Refused: `403` with
  `{detail, error, capability, required_tier, license_state, licensed_tier}`;
  `detail` is always a readable sentence.
- Changes that alter behaviour take a `reason` (3 to 300 characters) and record who and when.
- No route returns secrets, private paths, IP addresses or visitor-typed text.
- CORS for owner routes allows only the Dock origins: `http://127.0.0.1:1431`,
  `http://localhost:1431`, `http://tauri.localhost`, `https://tauri.localhost`.

## 1. Discovery and identity

`GET /api/dock/contract` (public)
```json
{ "contract": "orbs-website-host/1", "site_id": "spruked-website", "domain": "spruked.com",
  "orb_name": "CALI", "owner_auth": "password" }
```
The Dock refuses a host whose `site_id` differs from its deployment profile.

## 2. Owner authentication

| Route | Body / result |
|---|---|
| `POST /api/dock/auth/login` | `{email, password}` → `{token, user: {email, name}}`. `email` holds the owner's email **or username**. |
| `GET /api/dock/auth/me` | `{email, name}` |
| `POST /api/dock/auth/logout` | `{signed_out: true}`; the server should revoke the token |

The owner has one login (email or username) and one password. Nothing else: no pairing
code, no key to type. The owner account is created when Orb Weaver manufactures the
website (`deployment/orbs-owner-account.json`, password saved as a salted hash) or on the
server with a set-owner command. Visitors never sign in.

## 3. Entitlements and license

| Route | Capability |
|---|---|
| `GET /api/dock/entitlements` → `orbs-entitlements/1` | owner |
| `POST /api/dock/license` `{license}` | `license.install` (safety) |

A host with no verification key installed is `unprovisioned` and keeps its pre-licensing
behaviour. See `Website_Dock_Station_Tier_Specification_Rev0.1.md`.

## 4. Project, presence and lifecycle

| Route | Capability |
|---|---|
| `GET /api/dock/projects`, `GET /api/dock/projects/{id}` | `orb.status` |
| `GET /api/dock/projects/{id}/orb-dock` | `orb.status` |
| `GET /api/dock/projects/{id}/orb-dock/presence` | `orb.status` |
| `POST /api/dock/projects/{id}/orb-dock/presence` `{state, reason}` | `orb.dock` (safety) / `orb.deploy` |
| `GET /api/orb/public-presence` → `{state}` | public |

Every presence object carries:
```json
{ "state": "docked | deployed", "changed_at": "...", "reason": "...",
  "deployable": true, "deployment_basis": "installed_runtime_verified | published_configuration | null",
  "basis_detail": "One sentence." }
```
`deployable` is computed by the host: a verified installed runtime or a published
configuration, and a license that grants `orb.deploy`. The Dock enables Deploy from it.

**While docked**, every public interaction route refuses with
`503 {"error":"orb_docked","detail":"..."}`: the page loader, visitor text and voice turns,
speech recognition, speech synthesis and tool invocation. Owner routes keep working.

## 5. Diagnostics

| Route | Capability |
|---|---|
| `GET /api/dock/orb/capabilities` | `diagnostics.health` |
| `GET /api/dock/orb/site-world-diagnostics?domain=` | `diagnostics.health` |
| `POST /api/dock/orb/startup-readiness` | `diagnostics.readiness` (owner-initiated only) |
| `POST /api/dock/orb/website-text` `{transcript, project_id, synthesize_tts}` | `diagnostics.chat`; must use the same answer path as visitors; owner turns never enter visitor memory or learning |
| `GET /api/dock/orb/speech/{id}` | `diagnostics.chat` |

## 6. Runtime capabilities and tools

`GET /api/dock/runtime/capabilities` (`permissions.view`) → `orbs-runtime-capabilities/1`
```json
{ "format": "orbs-runtime-capabilities/1", "site_id": "...", "measured_at": "...",
  "tools": [ {
    "id": "website.navigate", "description": "...", "input_schema": { },
    "category": "Navigation", "risk": "read | guide | listen | act",
    "execution": "server | browser", "requires_visitor_consent": false,
    "states": { "defined": true, "implemented": true, "licensed": true, "configured": true,
                "reachable": null, "ready": null, "enabled": true },
    "owner_setting": { "enabled": false, "changed_at": "...", "reason": "..." },
    "last_action": { "at": "...", "event": "admission", "status": "accepted", "origin": "model" }
  } ] }
```
- `states` are separate facts. `null` means not measured; never report `true` without a
  measurement or configuration that proves it.
- Admission and verification are **per action**, never permanent tool states. They appear
  in `last_action` and the audit.
- A tool that is not executed by the runtime is not listed. A catalog entry is not a tool.

`POST /api/dock/tools/{tool_id}/permission` `{enabled, reason}` (`permissions.revoke`,
safety; switching on a tool outside the default set needs `tools.configure`).
Enforcement on the host, effective on the next turn:
1. A disabled tool is removed from the tool list given to the ORB's reasoning.
2. Any invocation of a disabled tool, by the model or the browser, is refused and audited.

`GET /api/dock/tools/audit?limit=100` (`permissions.audit`) → `orbs-tool-audit/1`
```json
{ "entries": [ { "at": "...", "event": "admission | refusal | browser_result | owner_permission_change",
  "tool": "...", "status": "...", "request_id": "...", "origin": "model | visitor_browser | owner",
  "arguments": { }, "detail": "..." } ] }
```
Free text typed by visitors is never stored; store its length instead.

**Execution path a tool action must follow** (the host owns every step):
1. Intent: the model returns a `tool_call`, or the browser requests a tool.
2. Validation: tool is registered, enabled, licensed; arguments match `input_schema`.
3. Governance: the host's admission (Doctrine, TPC and Harmonizer where integrated) admits or refuses this specific action.
4. Execution: server tools run on the host; browser tools return a `browser_dispatch` with a single-use `request_id` (expires in 120 s).
5. Verification: the browser reports the result with the same `request_id`; the host checks tool, route and expiry.
6. Receipt: steps 3 to 5 are recorded in the audit. The ORB may say an action was done only after a successful receipt.

## 7. Input devices

`GET /api/dock/devices/policy` (`orb.status`) → `orbs-device-policy/1`
```json
{ "format": "orbs-device-policy/1",
  "microphone": { "preference": "camera_microphone | system_default", "fallback": "system_default" },
  "camera": { "observation": "off | visitor_consent" },
  "changed_at": "...", "reason": "...",
  "measured": { "camera_microphone_sessions": 0, "default_microphone_sessions": 0,
                "microphone_failures": 0, "measured_at": "..." } }
```
`PUT /api/dock/devices/policy` `{microphone: {preference}, camera: {observation}, reason}` (`voice.select`).

Applied by the website's loader in each visitor's browser, only after that visitor grants
the browser permission:
- **Camera microphone first:** call `enumerateDevices()`; the camera microphone is the
  `audioinput` whose `groupId` equals a `videoinput`'s `groupId` (same physical device).
  Request it with `deviceId: {exact: ...}`.
- **Fallback:** if there is no such device, it is not permitted, or it fails or ends
  (`devicechange`, track `ended`), use the browser's default microphone. Report which one
  was used in the session metrics, never the device label.
- **Camera observation** is off by default. When the owner allows it, the visitor is
  asked separately and the camera is used only while that visitor consents. Microphone
  consent never implies camera consent.
- The Dock never grants or requests browser permission.

## 8. Acoustic profile

`GET /api/dock/acoustic/profile` (`orb.status`) → `orbs-acoustic-profile/1`
```json
{ "format": "orbs-acoustic-profile/1", "master_volume": 0.8,
  "events": [ { "id": "orb.wake", "label": "Wake", "description": "...",
    "canonical_sound_id": "canonical.wake", "selected_sound_id": "canonical.wake",
    "volume": 0.7, "enabled": true } ],
  "sounds": [ { "id": "canonical.wake", "label": "Wake (canonical)", "source": "canonical",
    "protected": true, "events": ["orb.wake"] },
    { "id": "pkg.example.wake", "label": "...", "source": "package", "package_id": "...",
      "package_name": "...", "protected": false, "events": ["orb.wake"] } ],
  "packages": [ { "id": "...", "name": "...", "version": "...", "publisher": "..." } ] }
```
`PUT /api/dock/acoustic/events/{event_id}` `{selected_sound_id?, volume?, enabled?, reason}`:
volume and mute need `orb.status`; choosing a different sound needs `voice.select`.
`GET /api/dock/acoustic/sounds/{sound_id}/preview` returns the audio (owner only).

Rules:
- The host reports its own canonical events and sounds; the Dock lists only what the host
  reports. The seven canonical sound assets and their event mappings are protected: they
  cannot be deleted, replaced or altered, and every event can always be restored to its
  canonical sound.
- Package sounds come only from installed, verified marketplace packages
  (`orbs-extension/1`, declarative). Removing a package returns its events to canonical.

## 9. Runtime services (planned)

`GET /api/dock/runtime/services`: each service's ID, owner, contract version, sanitized
endpoint, runtime state (configured, reachable, ready, degraded, unavailable, unknown),
measured time, instance identity, configuration revision, dependencies and supported
recovery actions. An open port or a 200 response alone never establishes that the right
service is running. Not yet implemented on any host.
