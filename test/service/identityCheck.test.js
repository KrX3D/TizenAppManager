// .github/scripts/check-identity.js: the app's Tizen IDs may only change
// with a new major version, and all places that name them must agree.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('fs');
const { join } = require('path');

const ROOT = join(__dirname, '../..');
const { readIdentity, compareWithRelease, checkSources } = require(join(ROOT, '.github/scripts/check-identity.js'));

const xml = (version, pkg, app, service, widget) => `<?xml version="1.0"?>
<widget xmlns:tizen="http://tizen.org/ns/widgets" id="${widget || 'https://github.com/KrX3D/TizenAppManager'}" version="${version}">
    <tizen:application id="${app}" package="${pkg}" required_version="3.0"/>
    <tizen:service id="${service}"><tizen:content src="x.js"/></tizen:service>
</widget>`;

const v2 = readIdentity(xml('2.0.0', 'krx3dTAM01', 'krx3dTAM01.TizenAppManager', 'krx3dTAM01.AppManagerService'));

describe('readIdentity', () => {
    it('reads version, widget id, package, app and service IDs', () => {
        assert.deepEqual(v2, { version: '2.0.0', widgetId: 'https://github.com/KrX3D/TizenAppManager', packageId: 'krx3dTAM01', appId: 'krx3dTAM01.TizenAppManager', serviceIds: ['krx3dTAM01.AppManagerService'] });
    });
});

describe('compareWithRelease', () => {
    it('passes when nothing changed', () => {
        assert.deepEqual(compareWithRelease(Object.assign({}, v2, { version: '2.0.5' }), v2, 'v2.0.0'), []);
    });
    it('fails when the app ID changes within a major version', () => {
        const next = readIdentity(xml('2.1.0', 'krx3dTAM01', 'krx3dTAM01.Other', 'krx3dTAM01.AppManagerService'));
        assert.equal(compareWithRelease(next, v2, 'v2.0.0').length, 1);
    });
    it('fails when the service ID or widget id changes', () => {
        const next = readIdentity(xml('2.0.1', 'krx3dTAM01', 'krx3dTAM01.TizenAppManager', 'krx3dTAM01.Svc', 'https://example.org/'));
        assert.equal(compareWithRelease(next, v2, 'v2.0.0').length, 2);
    });
    it('allows a new identity with a new major version (1.x -> 2.0.0)', () => {
        const v1 = readIdentity(xml('1.1.69', 'xvvl3S1bTI', 'xvvl3S1bTI.TizenBrewStandalone', 'xvvl3S1bTI.InstallerService', 'https://github.com/reisxd/TizenBrewInstaller'));
        assert.deepEqual(compareWithRelease(v2, v1, 'v1.1.69'), []);
    });
    it('passes without a release', () => {
        assert.deepEqual(compareWithRelease(v2, null, ''), []);
    });
});

describe('checkSources', () => {
    const read = p => readFileSync(join(ROOT, p), 'utf8');
    const files = {
        selfIdentity: read('client/services/app-manager-service/utils/selfIdentity.js'),
        knownApps: read('client/ui/src/utils/knownApps.js'),
        appJsx: read('client/ui/src/app.jsx')
    };
    it('the repo agrees with client/config.xml', () => {
        assert.deepEqual(checkSources(readIdentity(read('client/config.xml')), files), []);
    });
    it('reports a mismatch', () => {
        const other = readIdentity(xml('2.0.0', 'abcdefghij', 'abcdefghij.App', 'abcdefghij.Svc'));
        assert.equal(checkSources(other, files).length, 5);
    });
});
