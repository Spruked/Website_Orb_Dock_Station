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
| `orb_name` | The ORB's name, shown on sign-in and in the window title. |
| `website_name` | The website's name as the owner knows it. |
| `contract` | `orbs-website-host/1` |

## Stamp and build

```bash
node packaging/stamp-deployment.mjs /path/to/profile.json
npm --prefix frontend run build:deployment            # interface with the profile built in
cd desktop/src-tauri
npx tauri build --config tauri.deployment.conf.json   # installer with its own identity
```

The stamp writes two ignored files: `frontend/.env.deployment.local` and
`desktop/src-tauri/tauri.deployment.conf.json`. The overlay gives the installation its own
application ID (`com.spruked.orbs.websitedockstation.<deployment id>`), product and window name,
and a security policy that allows only that website. Installations for different websites
therefore install side by side and share nothing.

`--development` allows an `http://` origin (a local host) and keeps development behaviour.
Never ship a development stamp.
