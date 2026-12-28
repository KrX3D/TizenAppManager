"use strict";

const {
    existsSync,
    readFileSync,
    writeFileSync,
    unlinkSync,
    renameSync,
    mkdirSync,
    openSync,
    closeSync,
    accessSync,
    constants,
    chmodSync
} = require("fs");
const { homedir } = require("os");
const { moveLegacyFile } = require("./legacyFile.js");

const CONFIG_PATH = `${homedir()}/share/tizenAppManagerConfig.json`;
// Name before v2.0.0.
moveLegacyFile(`${homedir()}/share/tizenbrewInstallerConfig.json`, CONFIG_PATH);

function getDefaultConfig() {
    return {
        authorCert: null,
        distributorCert: null,
        password: null
    };
}

function ensureShareDir() {
    if (!existsSync(`${homedir()}/share`)) {
        mkdirSync(`${homedir()}/share`);
    }
}

function readConfig() {
    if (!existsSync(CONFIG_PATH)) {
        return getDefaultConfig();
    }

    try {
        return JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
    } catch (_) {
        return getDefaultConfig();
    }
}

function writeConfig(config) {
    ensureShareDir();

    // Holds a private key and its password: readable by this app only.
    writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 4), {
        encoding: "utf8",
        mode: 0o600
    });
    // "mode" only counts for a new file.
    try { chmodSync(CONFIG_PATH, 0o600); } catch (_) {}
}

// Apps signed with a certificate can only be updated with the same one, so
// the old file is kept as .bak when a new certificate replaces it.
function backupConfig() {
    if (!readConfig().authorCert) return;
    const backupPath = CONFIG_PATH + ".bak";
    writeFileSync(backupPath + ".tmp", readFileSync(CONFIG_PATH), { mode: 0o600 });
    renameSync(backupPath + ".tmp", backupPath);
}

function canActuallyWriteConfig() {
    try {
        if (!existsSync(CONFIG_PATH)) {
            return true;
        }

        accessSync(CONFIG_PATH, constants.R_OK | constants.W_OK);

        // Real test: try opening for read/write
        const fd = openSync(CONFIG_PATH, "r+");
        closeSync(fd);

        return true;
    } catch (_) {
        return false;
    }
}

function canActuallyDeleteConfig() {
    try {
        if (!existsSync(CONFIG_PATH)) {
            return true;
        }

        // Deleting depends on directory permissions / security context,
        // not only file mode. Best local probe we can do here:
        accessSync(`${homedir()}/share`, constants.W_OK);
        return true;
    } catch (_) {
        return false;
    }
}

function tryFixConfigPermissions() {
    try {
        if (!existsSync(CONFIG_PATH)) {
            return { success: true, reason: "missing" };
        }

        // This may help on normal Unix permissions,
        // but won't bypass Tizen ownership/security labeling.
        chmodSync(CONFIG_PATH, 0o600);

        return {
            success: canActuallyWriteConfig(),
            reason: "chmod_attempted"
        };
    } catch (e) {
        return {
            success: false,
            reason: e.message
        };
    }
}

function deleteConfig() {
    if (!existsSync(CONFIG_PATH)) {
        return { success: true, deleted: false, reason: "missing" };
    }

    try {
        unlinkSync(CONFIG_PATH);
        return { success: true, deleted: true };
    } catch (e) {
        return {
            success: false,
            deleted: false,
            reason: e.message
        };
    }
}

module.exports = {
    CONFIG_PATH,
    readConfig,
    writeConfig,
    backupConfig,
    deleteConfig,
    canActuallyWriteConfig,
    canActuallyDeleteConfig,
    tryFixConfigPermissions
};