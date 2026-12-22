# Packaging one installation

Orb Weaver manufactures each Dock Station installation from this source. The only
per-installation input is a deployment profile. Profiles are deployment data: they are not
committed to this repository.

## Deployment profile (`orbs-deployment-profile/1`)

| Field | Meaning |
|---|---|
| `format` | `orbs-deployment-profile/1` |
| `deployment_id` | Unique per installation, `dep_` followed by 8 to 40 lowercase letters or digits. Never reused. |
| `site_id` | The website's site ID. Must equal the `site_id` its host reports at `GET /api/dock/contract`. |
| `origin` | The website's public HTTPS origin, for example `https://example.com`. |
| `asset_origin` | Optional. Where ORB skins are served, if not the origin. |
| `allowed_origins` | Optional. Other origins of the same website, such as `https://www.example.com`. |
| `orb_name` | The ORB's name, shown on sign-in. |
| `dock_label` | Optional. The name on the shortcut, window and tray. Defaults to `orb_name`. |
| `website_name` | The website's name as the owner knows it. |
| `contract` | `orbs-website-host/1` |

## Stamp and build

Orb Weaver's manufacturing run (`manufacture_website_orb(..., credentials=...)`) writes the signed
profile to the package as `deployment/dock-deployment-profile.json`, next to the website's
license, verification key and pairing record. A shipped stamp must verify the signature:

```bash
node packaging/stamp-deployment.mjs <package>/deployment/dock-deployment-profile.json \
  --public-key <package>/deployment/orbs-license-public-key.pem
npm --prefix frontend run build:deployment            # interface with the profile built in
cd desktop/src-tauri
npx tauri build --config tauri.deployment.conf.json   # installer with its own identity
```

The stamp writes three ignored files: `frontend/.env.deployment.local`,
`desktop/src-tauri/tauri.deployment.conf.json` and
`desktop/src-tauri/nsis/dock-shortcuts.deployment.nsh`. The overlay gives the installation its own
application ID (`com.spruked.orbs.websitedockstation.<deployment id>`), product name (from the
website's name, which also names its install folder), window and tray name (from the label),
and a security policy that allows only that website. Installations for different websites
therefore install side by side and share nothing.

## Label

The desktop and Start menu shortcuts are named with the label alone, so an owner with several
Dock Stations can tell them apart. The window title is `<label> - ORBS Website Dock Station`.
To set a label that differs from the ORB's name, add `--label "<name>"` to the stamp command.
The label is presentation only; it never affects which website the Dock connects to.

If another program already owns `<label>.lnk`, the shortcut becomes `<label> Dock.lnk` and the
other one is left alone. Test: `node --test packaging/stamp-deployment.test.mjs`.

`--development` allows an `http://` origin and an unsigned bare profile (a local host) and keeps
development behaviour. Never ship a development stamp.
