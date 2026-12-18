// The app's own Tizen IDs. They must match client/config.xml (CI checks it,
// .github/scripts/check-identity.js) and must not change between releases:
// a package with the same package ID but another app ID replaces the files
// of the installed app but leaves its old entry behind, which then cannot
// start ("Kurz warten und erneut versuchen"), as seen going 1.x -> 2.0.0.
var SELF = {
    packageId: 'krx3dTAM01',
    appId: 'krx3dTAM01.TizenAppManager',
    serviceId: 'krx3dTAM01.AppManagerService'
};

function isSelfPackage(pkg) {
    return !!pkg && pkg.packageId === SELF.packageId;
}

// pkg: result of parsePackage(). Returns an error key when the package would
// replace this app with different IDs, otherwise null.
function checkSelfUpdate(pkg) {
    if (!isSelfPackage(pkg)) return null;
    if (pkg.appId !== SELF.appId) return 'errors.selfIdChanged';
    var services = pkg.serviceIds || [];
    if (services.indexOf(SELF.serviceId) === -1) return 'errors.selfIdChanged';
    return null;
}

module.exports = {
    SELF: SELF,
    isSelfPackage: isSelfPackage,
    checkSelfUpdate: checkSelfUpdate
};
