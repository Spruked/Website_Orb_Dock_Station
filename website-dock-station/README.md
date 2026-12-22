# ORBS Website Dock Station 0.4.0

The website owner's control center for one Website ORBS. Tauri 2 desktop host (tray, one
station window) with a React/Vite interface. It is never combined with the Desktop Dock.

One source builds every installation. Each installation is paired with one website through a
deployment profile stamped in at packaging time. No customer name, domain or site ID is in the
application code.

Specifications: ORBS Master Design & Development Specification Rev 1.1 (section 4);
`docs/Website_Dock_Station_Tier_Specification_Rev0.1.md`; status in `docs/IMPLEMENTATION_STATUS.md`.

## How it connects

1. The deployment profile (`orbs-deployment-profile/1`) names the website origin, its site ID,
   its ORB and the host contract. See `packaging/README.md`.
2. On sign-in the Dock calls `GET /api/dock/contract` on that website. It connects only if the
   host speaks `orbs-website-host/1` and its site ID matches the profile.
3. Every owner request then uses the `/api/dock/*` routes of that contract. The host decides
   everything: presence, Site World, diagnostics, entitlements.

A shipped build with no profile shows "This Dock Station is not paired" and connects nowhere.
A development build with no profile shows a labelled development host field, and may also reach
Orb Weaver's own development host, which predates the contract.

## Editions

The Dock reads `GET /api/dock/entitlements` on sign-in, every minute and when the window gets
focus, and shows the edition the website reports (Basic, Enhanced, Platinum, Unlicensed, or
Licensing not provisioned). Every page is Available, Pending (not built or not provided by the
website, in every edition) or Restricted (outside the website's edition). The website enforces
every request itself; nothing in the Dock grants access. `VITE_DOCK_TIER` only sets what is shown
before the first connection. `premium` is still accepted as `platinum`.

## What works

- **Sign-in** to the paired website; sessions are stored per website.
- **ORB Docking Bay:** dock and deploy with a required reason and off-peak advice; Deploy follows
  the website's `deployable` answer and its license; license card with in-Dock license install
  (the recovery path for an unlicensed website).
- **Diagnostics:** live tabs (Runtime readiness probe, API, Intelligence, Voice, Site World,
  Governance) and the ORB Diagnostic Chat (Enhanced and Platinum).
- **SEO & Search Intelligence:** all ten categories tracked, "Not measured" until connected;
  AEO, GEO and brand intelligence marked Platinum.
- **Other pages:** Pending, with what each edition will include. No values are shown.

## Rules this build follows

- No mock, sample or placeholder data. A value the website did not provide is shown as an
  explicit state ("Not reported", "Not measured", "Pending").
- The ORB in the bay is the published ORB the live site receives.
- Docking changes presence only. It grants no action authority.
- Every color is in `frontend/src/styles/theme.css` (Pro Prime Series AI LLC brand system).

## Run (development, native, no Docker)

```powershell
npm --prefix frontend install
npm --prefix desktop install
npm --prefix frontend run dev        # browser preview on http://127.0.0.1:1431
cd desktop; npm run dev              # Tauri window
```

To develop against one website, stamp its profile with `--development` and run
`npm --prefix frontend run build:deployment` (see `packaging/README.md`).

## Verified in 0.4.0

- `npm run build` and `npm run build:deployment` pass.
- Against the real POPS host (local), through the Dock UI: Basic, Enhanced, unlicensed and
  unprovisioned states; dock, blocked deploy, license install from the Dock, deploy (9 of 9).
- A Dock paired to another site ID refuses to connect.
- Not yet run: a Windows installer build from a stamped profile; a connection to Spruked
  (its host needs `GET /api/dock/contract` first).
