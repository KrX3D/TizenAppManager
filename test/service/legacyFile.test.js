// Files in ~/share that still carry the app's name from before v2.0.0.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const { join } = require('path');

const SERVICE = join(__dirname, '../../client/services/tizenbrew-installer-service');
const { moveLegacyFile } = require(join(SERVICE, 'utils/legacyFile.js'));

function tmp() { return fs.mkdtempSync(join(os.tmpdir(), 'tam-legacy-')); }

describe('moveLegacyFile', () => {
    it('moves the old file to the new name', () => {
        const d = tmp();
        fs.writeFileSync(join(d, 'old.json'), 'cert');
        assert.equal(moveLegacyFile(join(d, 'old.json'), join(d, 'new.json')), true);
        assert.equal(fs.readFileSync(join(d, 'new.json'), 'utf8'), 'cert');
        assert.equal(fs.existsSync(join(d, 'old.json')), false);
    });

    it('never overwrites an existing new file', () => {
        const d = tmp();
        fs.writeFileSync(join(d, 'old.json'), 'old');
        fs.writeFileSync(join(d, 'new.json'), 'new');
        assert.equal(moveLegacyFile(join(d, 'old.json'), join(d, 'new.json')), false);
        assert.equal(fs.readFileSync(join(d, 'new.json'), 'utf8'), 'new');
        assert.equal(fs.existsSync(join(d, 'old.json')), true);
    });

    it('does nothing when there is no old file', () => {
        const d = tmp();
        assert.equal(moveLegacyFile(join(d, 'old.json'), join(d, 'new.json')), false);
        assert.equal(fs.existsSync(join(d, 'new.json')), false);
    });
});

describe('service start', () => {
    it('moves the saved certificate config and signing key', () => {
        const home = tmp();
        fs.mkdirSync(join(home, 'share'));
        fs.writeFileSync(join(home, 'share', 'tizenbrewInstallerConfig.json'), '{"password":"x"}');
        fs.writeFileSync(join(home, 'share', 'tizenbrewInstallerSigningKey.json'), '{"k":1}');
        const { execFileSync } = require('child_process');
        execFileSync(process.execPath, ['-e',
            `require(${JSON.stringify(join(SERVICE, 'utils/configuration.js'))});` +
            `require(${JSON.stringify(join(SERVICE, 'utils/localSigningKey.js'))});`],
            { env: Object.assign({}, process.env, { HOME: home, USERPROFILE: home }) });
        assert.equal(fs.readFileSync(join(home, 'share', 'tizenAppManagerConfig.json'), 'utf8'), '{"password":"x"}');
        assert.equal(fs.readFileSync(join(home, 'share', 'tizenAppManagerSigningKey.json'), 'utf8'), '{"k":1}');
        assert.equal(fs.existsSync(join(home, 'share', 'tizenbrewInstallerConfig.json')), false);
    });
});
