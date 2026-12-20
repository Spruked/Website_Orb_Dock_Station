# ORBS Website Dock Station v0.3 (preliminary)

The website owner's control center for the Website ORB. It is a separate build that follows the
Desktop ORBS Dock Station (Orb_Dock_Station_v2.1): the same Tauri 2 host, tray, layout, sidebar,
status banner and Docking Bay. It is never combined with the Desktop Dock.

Specification: ORBS Master Design & Development Specification, Revision 1.1, section 4.

## POPS Proof

The station defaults to `https://popsproof.com` for the owner API and the published ORB skin.
For a browser preview, run `npm --prefix frontend run dev` and open
`http://127.0.0.1:1431`. Sign in with the POPS Dock owner account. If the station has
saved server settings, set both addresses to `https://popsproof.com` under Server settings.

The Docking Bay reads presence from the POPS Website ORB host. Diagnostics → Site World
reads the supplied Pops Proof export from Orb Weaver's client vault. The export identifies
Crawl #2 as current and links Audit #1 to Crawl #1. The Dock shows those source IDs.

Open the Windows desktop shortcut and sign in to connect to the configured host
automatically. The production POPS backend handles ORB commands and diagnostic
chat. The public website checks the presence state every 15 seconds. The backend
uses Voice Studio on Windows for speech synthesis and transcription. Diagnostics
→ Run live readiness probe checks that service along with cognition, Site World
and governance.

## What is in v0.1

- **Tauri 2 host** (`desktop/`). One station window plus a tray icon. Closing the window hides it to the tray. It starts no ORB process, opens no local listener and holds no credentials. `cargo check` passes.
- **Owner sign-in** with the Orb Weaver owner account (`/api/auth/login`). Nothing is pre-filled. The Orb Weaver server address can be changed on the sign-in screen.
- **Website selection** when the account owns more than one website.
- **Navigation** per the spec: ORB Docking Bay, Overview, Learning & Development, Speech & Listening,
  Intelligence & Models, Tools & Permissions, Visitor Interactions, Statistics & Conversions,
  SEO & Search Intelligence, Diagnostics, ORBS Marketplace. Camera & Sensors, Appearance & Motion and Live Test are removed; Conversations is replaced by Visitor Interactions.
- **ORB Docking Bay.** These states are built:
  - **Docked:** the ORB is withdrawn from the live site for maintenance, and the bay shows the deployed ORB's skin.
  - **Deployed:** the ORB is live on the website, and the bay shows an empty seat with the plug.
  - **Presence unknown** and **presence not available on this server.**

  Docking asks for confirmation, advises off-peak hours and records a reason.

  The bay also shows Orb Weaver's real data for website deployment, the deployed ORB, Site World, intelligence and voice, and governance.
- **SEO & Search Intelligence:** all ten categories are tracked, including AEO and GEO, each labelled with its source and showing "Not measured" until it is connected.
- **Diagnostics** follows the Desktop Dock layout: tabs with a health light, the value, when it was measured and where it came from, and the diagnostic chat at the bottom.
  - Live tabs: Runtime readiness (a live probe, run only when the owner starts it), API, Intelligence, Voice, Site World and Governance.
  - The other tabs state that no measurement source is connected yet.
- **ORB Diagnostic Chat:**
  - The owner talks to the live Website ORB through Orb Weaver's own runtime path (`/api/orb/website-text`).
  - The reply text is exactly what the ORB speaks, and the station can play the spoken reply.
  - Each reply shows what the runtime reported: the provider, answer lane, confidence, evidence count, speech result and time taken.
  - Replies can be cancelled, copied, exported or cleared.
  - Orb Weaver currently records owner turns as learning candidates, the same as visitor turns. The chat says so.
- **Other pages:** each states "Not built yet" and lists its specified scope. They show no values.

## Rules this build follows

- No mock, sample or placeholder data. A value Orb Weaver did not provide is shown as an explicit state, such as "Not reported", "Not measured" or "Not published".
- The ORB in the bay is the **published** ORB that the live site receives, never the draft skin and never an image bundled into the station.
- Orb Weaver owns configuration, publication, presence, Site World, governance and evidence. The station keeps no authoritative copy of any of these.
- Docking changes presence only. It grants no action authority.
- Every color is in `frontend/src/styles/theme.css`. v0.3 uses the Pro Prime Series AI LLC brand system:
  - Quantum Blue `#0057FF`
  - Electric Cyan `#00E5FF`
  - Platinum Silver `#C0C6D4`
  - Obsidian Black `#060810`
  - Arctic White `#F5F8FA`
  - Prime Gold `#D4AF37`, for the Premium mark only

  Headlines use Montserrat, body text uses Inter, and technical values use JetBrains Mono. The fonts are bundled, so nothing loads from the internet. Green and red appear only as health signals.
- **Logo.** The Pro Prime logo is cut from the brand board image. Replace `frontend/src/assets/pro-prime-series-logo.png` and the icons in `desktop/src-tauri/icons/` with the original logo files when they are available.

## Needs the Orb Weaver presence addition (next step)

The Docking Bay uses three things that Orb Weaver does not provide yet:

1. `GET /api/projects/{id}/orb-dock/presence` returns `{ state: "docked" | "deployed", changed_at, reason }`.
2. `POST /api/projects/{id}/orb-dock/presence` with `{ state, reason }`, for the authenticated owner only.
3. A `deployed_orb_identity` field in `GET /api/projects/{id}/orb-dock`, built from the **published** policy.

In addition, the site's ORB loader must withhold the ORB while presence is `docked`. Until these exist, the bay correctly reports "Presence not available" and both Dock and Deploy stay disabled.

## Run (development, native, no Docker)

To connect this station to a local Orb Weaver instance, set the API address to
`http://127.0.0.1:16500` and the asset address to `http://127.0.0.1:16510`.

```powershell
npm --prefix frontend install
npm --prefix desktop install
cd desktop
npm run dev          # Tauri window, frontend dev server on 127.0.0.1:1431
```

Browser-only preview: `npm --prefix frontend run dev`, then open http://127.0.0.1:1431.

Port 1431 keeps it clear of the Desktop Dock (1421).

The Tauri content security policy allows POPS Proof, Orb Weaver and loopback servers.
A different server address also needs to be added to `connect-src`, `img-src`
and `media-src` in `desktop/src-tauri/tauri.conf.json`.

## Orb Weaver revisions found while building (not changed)

- **Owner diagnostic turns become learning candidates.** `/api/orb/website-text` records them as learning candidates (SKG outcome writeback and site-learning interaction). An owner-diagnostic mode is needed to keep them out of learning.
- **orbsweaver.com is not registered.** `ORB_INSTALL_SITES` lists `orbweaver.spruked.com` and not orbsweaver.com, so the live readiness probe and the site-ID paths do not recognize orbsweaver.com yet.
- **The legacy providers are still Orb Weaver's providers.** Capabilities report llama.cpp Qwen 2.5 and Kokoro. Nemotron and Voice Studio are not connected.

## Verified in this build

- `npm run build`: passes.
- `cargo check` on Linux: passes. A Windows build has not been run yet.
- Run against the real Orb Weaver backend (commit b8bdb8a) on a local throwaway database:
  - sign-in, website selection, the Docking Bay with live Orb Weaver data, the SEO page and the Diagnostics tabs all work;
  - one diagnostic chat turn was sent through the real runtime and its answer was shown;
  - presence correctly reports "not available", because Orb Weaver does not have it yet.
