/**
 * Known apps — single source of truth.
 * To add a new app, just add an entry here. Everything else is derived.
 *
 * key:      short constant name used in PKG / PKG_ID
 * repoName: last segment of GitHub repo path, lowercase (null if no repo)
 * pkgId:    the short Tizen package ID (before the dot)
 * appName:  the Tizen app name (after the dot)
 */
export const KNOWN_APPS = [
    { key: 'APP_MANAGER',         repoName: 'tizenappmanager',    pkgId: 'xvvl3S1bTI', appName: 'TizenAppManager' },
    { key: 'TIZENTUBE',           repoName: 'tizentube',          pkgId: 'krx3dTtSt1', appName: 'TizenTubeStandalone' },
    // App ID of the USB bootstrap app made by the wgt-to-usb tool (fixed by that tool).
    { key: 'USB_BOOTSTRAP',       repoName: null,                 pkgId: 'xvvl3S1bTU', appName: 'TizenBrewStandalone' },
    { key: 'TIZENYOUTUBE',        repoName: null,                 pkgId: 'krx3dYtV01', appName: 'TizenYouTube' },
];

// Full app IDs:  PKG.APP_MANAGER  → 'xvvl3S1bTI.TizenAppManager'
export const PKG = KNOWN_APPS.reduce(function(acc, a) {
    acc[a.key] = a.pkgId + '.' + a.appName;
    return acc;
}, {});

// Package-only IDs:  PKG_ID.APP_MANAGER  → 'xvvl3S1bTI'
export const PKG_ID = KNOWN_APPS.reduce(function(acc, a) {
    acc[a.key] = a.pkgId;
    return acc;
}, {});

// repoName → full package ID (for version checking). Skips entries with no repoName.
export const REPO_NAME_TO_PACKAGE_ID = KNOWN_APPS.reduce(function(acc, a) {
    if (a.repoName) acc[a.repoName] = a.pkgId + '.' + a.appName;
    return acc;
}, {});
