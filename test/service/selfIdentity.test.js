// The service refuses to install a package that would replace this app with
// other IDs (what broke the Tizen 5.5 TV going 1.1.69 -> 2.0.0 in place).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('path');

const SERVICE = join(__dirname, '../../client/services/app-manager-service');
const { SELF, isSelfPackage, checkSelfUpdate } = require(join(SERVICE, 'utils/selfIdentity.js'));

const self = (over) => Object.assign({ packageId: SELF.packageId, appId: SELF.appId, serviceIds: [SELF.serviceId], version: '2.0.1' }, over);

describe('checkSelfUpdate', () => {
    it('allows an update with the same IDs', () => {
        assert.equal(checkSelfUpdate(self()), null);
        assert.equal(isSelfPackage(self()), true);
    });
    it('refuses the same package with another app ID', () => {
        assert.equal(checkSelfUpdate(self({ appId: SELF.packageId + '.Other' })), 'errors.selfIdChanged');
    });
    it('refuses the same package with another or missing service ID', () => {
        assert.equal(checkSelfUpdate(self({ serviceIds: [SELF.packageId + '.InstallerService'] })), 'errors.selfIdChanged');
        assert.equal(checkSelfUpdate(self({ serviceIds: [] })), 'errors.selfIdChanged');
        assert.equal(checkSelfUpdate(self({ serviceIds: undefined })), 'errors.selfIdChanged');
    });
    it('ignores other packages and unparsable ones', () => {
        assert.equal(checkSelfUpdate({ packageId: 'krx3dTtSt1', appId: 'krx3dTtSt1.Anything', serviceIds: [] }), null);
        assert.equal(checkSelfUpdate({ packageId: 'xvvl3S1bTI', appId: 'xvvl3S1bTI.TizenBrewStandalone', serviceIds: [] }), null);
        assert.equal(checkSelfUpdate(null), null);
        assert.equal(isSelfPackage(null), false);
    });
});
