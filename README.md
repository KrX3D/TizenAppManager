<p align="center"><img src="client/icon.png" width="128" alt=""></p>

# Tizen App Manager

Install, update and remove apps on Samsung Tizen TVs straight from GitHub releases, a USB stick or your phone's browser. Unsigned packages are signed on the TV (below Tizen 7), and Tizen 7+ TVs are re-signed with your Samsung certificate.

- **Saved repos**: pick any release, see the changelog, update everything at once. Repo lists on GitHub keep several TVs in sync.
- **Browser access**: a dashboard at `http://<tv-ip>:8091/remote` (PIN protected) to install files or links, manage repos and lists, and back up the settings.
- **Desktop**: the same app for a PC or an Android phone (Termux) to install onto a TV over the network.

## Installation

You need a PC or an Android phone for the first install. Download Tizen App Manager Desktop for your system from the [latest release](https://github.com/KrX3D/TizenAppManager/releases/latest), start it, connect to the TV and choose **Install Tizen App Manager**. After that the TV app updates itself from Saved Repos.

### Running Desktop from source

Useful on Termux or if you don't want a prebuilt binary:

1. Install [Node.js](https://nodejs.org/) (on Android: [Termux](https://termux.com/) and `pkg install nodejs`).
2. Install [git](https://git-scm.com/) (on Termux: `pkg install git`).
3. `git clone https://github.com/KrX3D/TizenAppManager.git`
4. `cd TizenAppManager/client/ui && npm install --force && npm run build`
5. `cd ../services/app-manager-service && npm install`
6. `node .` opens http://localhost:8091/ui/dist/index.html in your browser once the service runs (set `TAM_NO_BROWSER=1` to turn that off).

## Upgrading from 1.x

Version 2.0.0 is the first under the new name and a **new app**: package `krx3dTAM01`, app ID `krx3dTAM01.TizenAppManager`, service `krx3dTAM01.AppManagerService` (1.x: `xvvl3S1bTI`). It does not install over 1.x but next to it, so the TV never ends up with a half-replaced app.

1. In 1.x, open `/remote` > Backup and download a backup (with the signing key).
2. Uninstall the old installer (1.x) on the TV. Both use port 8091, so only one can run.
3. Install 2.0.0, from the PC with Desktop or from a USB stick.
4. Open `/remote` on the TV again and restore the backup. Old 1.x backups are accepted.

The saved Samsung certificate and the signing key are files in `~/share`; 2.0.0 picks up the 1.x files on its first start if they are still there. Restore the backup anyway: it is the only way to get the saved repos, lists, locks and the GitHub token back, because each app has its own storage.

From 2.0.0 on the IDs stay fixed. CI checks that they only change with a new major version (`.github/scripts/check-identity.js`), and the app refuses to install a package with its own package ID but other app or service IDs (`errors.selfIdChanged`). Before the dashboard installs an update of the app itself, it asks and downloads a backup first.

## Unsigned packages (below Tizen 7)

A TV only installs packages with two signatures, `author-signature.xml` and `signature1.xml`. Some releases leave them out on purpose. The installer looks for both in the root of every package, no matter where it comes from (GitHub, USB, `/remote` file or link):

| TV | Package | What happens |
|---|---|---|
| Tizen 7+ | any | Re-signed with your Samsung certificate. |
| below 7 | signed | Installed unchanged. |
| below 7 | unsigned `.wgt` | Signed on the TV, then installed. No Samsung account needed. |
| below 7 | unsigned `.tpk` | Refused with an error message. |

**Keep the signing key.** The first unsigned `.wgt` makes the TV create its own author key in `~/share/tizenAppManagerSigningKey.json`. A TV accepts an update only if it is signed with the same author key as the installed app. If the key is lost, apps signed with it have to be uninstalled before they can be updated.

- "Delete certificate" on `/remote` removes only the Samsung certificate, never this key.
- The backup on `/remote` includes the key unless you untick it. The file contains the key in readable form, so don't share it.
- Each TV creates its own key. Restoring the backup on a second TV gives both the same one; if that TV already has a key, you are asked before it is replaced.
- Tizen App Manager Desktop keeps its key on the PC. Install an app always the same way, or copy the key over with a backup.

The other certificate files come from the Tizen SDK, see [`tizen-sdk-certs`](client/services/app-manager-service/tizen-sdk-certs/README.md). The "Tizen Developers CA" in there ends on 2027-01-01. The author certificate is made to end on the same day, because TVs check an ended certificate against the middle of its lifetime instead of today's date (according to the Tizen 5.5 and 6.5 source code).

## Repo lists

Instead of typing repos on the TV, keep them in a text/markdown file on GitHub and add it under Saved Repos > Add repo list (e.g. `owner/repo/repos.md`, optional `@branch`; GitHub file URLs also work).

```
# Comments and blank lines are ignored
KrX3D/HomeDock
- KrX3D/TizenTube        # bullets and trailing notes are fine
someone/else/more-repos.md   # another list: shown nested, removed again if this line is removed
```

- Lists are synced at startup, when the app is resumed and when Saved Repos opens. Repos that appear are added; repos that disappear are removed.
- Repos added by hand, and repos you lock (padlock button), are never removed by a sync. A list that can't be loaded is left untouched.
- Removing a list removes its unlocked repos and any nested lists with them. The eye button disables syncing for a list without removing anything.

## Release metadata line

An app repo can name its Tizen app in the body of its GitHub release, on one line:

```
APP_METADATA: {"appId":"krx3dTtSt1.TizenTubeStandalone","appName":"TizenTubeStandalone"}
```

- `APP_METADATA` is the name; the legacy `TBI_METADATA` is read the same way. Only the latest release is read.
- `appId` (the full Tizen app ID, `<package ID>.<app name>`) is how Tizen App Manager finds the installed app and its version (`tizen.application.getAppInfo(appId).version`), so the installed version and "update available" show even for apps that were never installed through it.
- `appName` is optional. It is stored with the release info but not shown anywhere yet.
- The JSON has to be on the same line. The line is hidden from the release notes shown on the TV.
- Without the line, the app ID is learned from the package the first time the app is installed through Tizen App Manager. Until then the app shows as not installed.
- Tizen App Manager up to 2.0.1 only knows `TBI_METADATA`. Keep writing `TBI_METADATA` as long as such versions are around; this repo's own releases still do.

## Network ports

| Port | Direction | What | Reachable from the network |
|---|---|---|---|
| TCP 8091 | phone/PC → TV | Installer service. From the network only the browser pages answer: `/remote` (install a .wgt/.tpk or link, install/update saved repos, repo lists, list and uninstall TV apps, TV info, token, backup, [Console](#browser-console)) and `/github-token`. Every action there needs the 6-digit PIN shown on the TV under **Browser access** (also in its QR code, new on every service start); after 5 wrong PINs in a minute it refuses for a minute. Everything else, including the WebSocket API, only answers the TV itself, and there not to other websites open in its browser. | Only `/remote` and `/github-token` |
| TCP 4794 | phone/PC → TV | Page for pasting the Samsung certificate JSON while resigning (Tizen 7+). Open only from the moment an install asks for the certificate until it is created, 30 minutes at most. Needs the PIN shown on the TV next to the QR code; the desktop build's own sign-in through `localhost` needs none. | Only while resigning |

Firewall/VLAN rule (e.g. UniFi): allow the phone or PC to reach the TV on TCP 8091 for the browser pages, and on 4794 to resign. Nothing else is needed.

**Downloads** are checked against the shipped root certificates (`client/services/app-manager-service/root-certs`), because the TVs' own are outdated. After a certificate error a release file is only accepted when its sha256 digest from GitHub matches; for a direct link the dashboard asks before it goes on without the check.

## Browser console

The dashboard at `http://<tv-ip>:8091/remote` has a **Console** page (German UI: **Konsole**, marked beta). It sends one command to the TV's sdb service and shows the text answer. Quick buttons run `0 applist` and `0 getduid`; arrow up/down brings back earlier commands.

**Labs pages.** Console and **TV Apps** are experimental and hidden from the menu. Click the logo at the top of the dashboard sidebar 7 times within 3 seconds to show them; do it again to hide them. The choice is remembered in that browser only. This only hides the menu entries: the API endpoints still work for anyone who has the PIN.

- The TV's sdbd decides what runs. Usually only the `0 <command>` forms are allowed (`0 applist`, `0 getduid`, `0 vd_appuninstall <id>` ...); other commands return an error or nothing.
- One line, at most 1000 characters. Commands run one at a time; after 60 seconds the answer so far is returned.
- Every command is written to the dashboard's Log page.
- Developer mode must be on with Host PC IP `127.0.0.1`, otherwise the service has no sdb connection (`errors.debuggingNotEnabled`).

The page calls `POST /remote/api/shell`, which you can also use directly. It needs the PIN (header `X-PIN`, or `pin` in the body or query) like every other `/remote` action:

```sh
curl -s -X POST http://<tv-ip>:8091/remote/api/shell \
  -H 'Content-Type: application/json' -H 'X-PIN: <pin>' \
  -d '{"command":"0 getduid"}'
# {"ok":true,"output":"...","ms":412}
```

| Status | Body `code` | Meaning |
|---|---|---|
| 200 | – | `output` is the raw answer (max. 512 KB), `ms` the run time. |
| 400 | `badCommand` | Empty, longer than 1000 characters, or contains a line break. |
| 403 / 429 | `pin` / `pinLocked` | Wrong PIN / 5 wrong PINs in the last minute. |
| 502 | e.g. `errors.debuggingNotEnabled`, `remote.sdbTimeout` | No sdb connection to the TV. |

## Restart after a self-update (experimental)

Installing the installer over itself closes the app on the TV. Just before that install, the service sends the TV app a `SelfUpdate` event (WebSocket event 12), and the app sets `tizen.alarm` relaunch alarms 7, 12, 20, 40 and 70 s later for its own app ID (`client/ui/src/utils/selfRelaunch.js`). The next start removes the leftover alarms. This applies to every install of the installer's own package on the TV: Saved Repos, dashboard upload or link, and USB.

Whether the alarms survive an update of the same package depends on the firmware. If the app does not come back, start it by hand.

## Permissions

Privileges are declared in `client/config.xml`. The ones the newer features need:

| Privilege | Used for |
|---|---|
| `http://tizen.org/privilege/application.info`, `http://tizen.org/privilege/package.info` | The dashboard's TV apps list (`tizen.application.getAppsInfo`, `tizen.package.getPackagesInfo`). |
| `http://developer.samsung.com/privilege/productinfo` | Model and firmware on the dashboard's TV & service page. |
| `http://tizen.org/privilege/alarm` | The relaunch alarms after a self-update (see above). First release with it: v1.1.62. |

## TV runtime checks

`.github/workflows/tv-runtime-checks.yaml` runs on every PR and push to `main` and fails when a change would break the TVs:

- `remote/dashboard.js` (the `/remote` page script) and the inline scripts of `/github-token` parse as ES5 (Chrome 47); `remote/dashboard.html` has no inline scripts.
- The built service bundle (`dist/index.js`) compiles on Node 4.4.3 (Tizen 5.5). This checks syntax only.
- The bundle starts on Node 4.4.3 and answers a request, so a package that needs a newer runtime function fails here.
- Signing an unsigned `.wgt` really runs on Node 4.4.3, including creating the key.
- `client/ui/src/lang/en.json` and `de.json` have the same keys.
- The unit tests pass and the built UI only uses syntax Chrome 47 knows.

Run the source checks locally with `npm install --prefix /tmp/tv-checks acorn@8` and `NODE_PATH=/tmp/tv-checks/node_modules node .github/scripts/check-tv-rules.js`.

## Package updates

`.github/workflows/update-packages.yaml` runs every Monday (or by hand under Actions > Update npm packages > Run workflow). It updates both `package-lock.json` files within the version ranges of `package.json`, opens a pull request, closes the one from an earlier week, and starts the TV runtime checks for it. Versions younger than 7 days are left out. Merging is up to you and publishes a release.

Not updated automatically: new major versions, `tizen` (pinned to a commit) and `ws-old`. `ws-old` has to stay on `ws` 4.x, because 5.2.10 does not load on Node 4.4.3.

## CI secrets

The release workflow (`.github/workflows/build-release.yaml`) uses these repository secrets (Settings > Secrets and variables > Actions):

| Secret | Used for |
| --- | --- |
| `GITHUB_TOKEN` | Provided automatically by GitHub. Pushes the version bump/tag and creates the release. |
| `TIZEN_AUTHOR_KEY` | Base64 of the author certificate (`.p12`) that signs the `.wgt`. |
| `TIZEN_AUTHOR_KEY_PW` | Password of that author certificate. |
| `TIZEN_CERT_BUNDLE` | Base64 `tar.gz` holding `distributor/sdk-public/tizen-distributor-signer.p12` from Tizen Studio. `tizenjs` normally downloads it from `download.tizen.org`, which now returns 404, so the workflow restores it into `~/share/.tizen-cert` instead. |

All three Tizen secrets are required. The workflow checks them first and stops with an error naming the missing one, before it bumps the version or tags.

`tizen.js` (reisxd) has no tags, so it is pinned to a commit: `TIZENJS_REF` in the workflow and the `tizen` dependency in `client/services/app-manager-service/package.json` (and its lockfile). Change all of them together to update it.

### Creating `TIZEN_CERT_BUNDLE`

Needs Tizen Studio installed (default path `C:\tizen-studio`). In PowerShell:

```powershell
tar -czf "$env:TEMP\tizen-cert.tgz" -C "C:\tizen-studio\tools\certificate-generator\certificates" distributor/sdk-public/tizen-distributor-signer.p12
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:TEMP\tizen-cert.tgz")) | Set-Clipboard
(Get-Clipboard).Length
Remove-Item "$env:TEMP\tizen-cert.tgz"
```

The printed length should be around 3,300 (GitHub's secret limit is 48,000 characters). Paste the clipboard as the secret value. Only this one file is needed because the build runs `tizenjs` with `-p public`.

## Thanks

Tizen App Manager started as a fork of [TizenBrew Installer](https://github.com/reisxd/TizenBrewInstaller) by Reis Can ([reisxd](https://github.com/reisxd)). Thank you for the original app and for [tizen.js](https://github.com/reisxd/tizen.js), which this app still uses.

## License

GPL-3.0, see [LICENSE](LICENSE). Copyright of the original code: Reis Can and contributors.
