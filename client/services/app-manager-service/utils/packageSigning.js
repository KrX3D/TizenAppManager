"use strict";

const JSZip = require('jszip');

// How a package has to be signed before this TV installs it.
const SigningMode = {
    SAMSUNG: 'samsung',           // re-sign with the Samsung certificate
    LOCAL: 'local',               // sign with the key created on this device
    NONE: 'none',                 // install as it is
    UNSIGNED_TPK: 'unsignedTpk'   // cannot be installed
};

// Both signatures have to be in the root of the package.
function inspectPackage(buffer) {
    return JSZip.loadAsync(buffer).then(zip => ({
        isWgt: !!zip.files['config.xml'],
        isTpk: !zip.files['config.xml'] && !!zip.files['tizen-manifest.xml'],
        isSigned: !!zip.files['author-signature.xml'] && !!zip.files['signature1.xml']
    }));
}

// Below Tizen 7 a signed package is never signed again: its author key would
// change and the TV would refuse it as an update of the installed app.
function chooseSigningMode(isTizen7OrHigher, info) {
    if (isTizen7OrHigher) return SigningMode.SAMSUNG;
    if (info.isSigned) return SigningMode.NONE;
    if (info.isWgt) return SigningMode.LOCAL;
    if (info.isTpk) return SigningMode.UNSIGNED_TPK;
    return SigningMode.NONE; // not a Tizen package; parsing reports that
}

module.exports = { SigningMode, inspectPackage, chooseSigningMode };
