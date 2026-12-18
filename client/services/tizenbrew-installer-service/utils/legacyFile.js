"use strict";

const { existsSync, renameSync } = require('fs');

// Before v2.0.0 the app had another name and its files in ~/share were named
// after it. Moves such a file to its new name once, so saved Samsung
// certificates and the signing key survive the update. Never overwrites a
// file that already has the new name. Returns true if it moved the file.
function moveLegacyFile(oldPath, newPath) {
    try {
        if (existsSync(newPath) || !existsSync(oldPath)) return false;
        renameSync(oldPath, newPath);
        return true;
    } catch (_) {
        return false;
    }
}

module.exports = { moveLegacyFile };
