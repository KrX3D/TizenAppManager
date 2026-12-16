// Signing of unsigned .wgt files on TVs below Tizen 7.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const { join } = require('path');
const crypto = require('crypto');

// The signing key is stored below the home directory.
const HOME = fs.mkdtempSync(join(os.tmpdir(), 'tbi-signing-'));
process.env.HOME = HOME;
process.env.USERPROFILE = HOME;

const SERVICE = join(__dirname, '../../client/services/tizenbrew-installer-service');
const JSZip = require(join(SERVICE, 'node_modules/jszip'));
const forge = require(join(SERVICE, 'node_modules/node-forge'));
const { inspectPackage, chooseSigningMode } = require(join(SERVICE, 'utils/packageSigning.js'));
const { resignPackage } = require(join(SERVICE, 'utils/SamsungCertificateCreation.js'));
const signingKey = require(join(SERVICE, 'utils/localSigningKey.js'));
const { deleteConfig, writeConfig } = require(join(SERVICE, 'utils/configuration.js'));

after(() => fs.rmSync(HOME, { recursive: true, force: true }));

function zip(files) {
    const z = new JSZip();
    Object.keys(files).forEach(name => z.file(name, files[name]));
    return z.generateAsync({ type: 'nodebuffer' });
}
const AUTHOR = { 'author-signature.xml': '<Signature/>' };
const DISTRIBUTOR = { 'signature1.xml': '<Signature/>' };
const WGT = { 'config.xml': '<widget/>', 'js/ä b.js': 'x' };
const TPK = { 'tizen-manifest.xml': '<manifest/>' };

describe('inspectPackage', () => {
    const cases = [
        ['unsigned .wgt', WGT, { isWgt: true, isTpk: false, isSigned: false }],
        ['signed .wgt', { ...WGT, ...AUTHOR, ...DISTRIBUTOR }, { isWgt: true, isTpk: false, isSigned: true }],
        ['.wgt with only the author signature', { ...WGT, ...AUTHOR }, { isWgt: true, isTpk: false, isSigned: false }],
        ['.wgt with only the distributor signature', { ...WGT, ...DISTRIBUTOR }, { isWgt: true, isTpk: false, isSigned: false }],
        ['.wgt with signatures in a subfolder', { ...WGT, 'a/author-signature.xml': '', 'a/signature1.xml': '' }, { isWgt: true, isTpk: false, isSigned: false }],
        ['unsigned .tpk', TPK, { isWgt: false, isTpk: true, isSigned: false }],
        ['signed .tpk', { ...TPK, ...AUTHOR, ...DISTRIBUTOR }, { isWgt: false, isTpk: true, isSigned: true }]
    ];
    for (const [name, files, expected] of cases) {
        it(name, async () => assert.deepEqual(await inspectPackage(await zip(files)), expected));
    }
    it('rejects a file that is not a zip', () => assert.rejects(inspectPackage(Buffer.from('nope'))));
});

describe('chooseSigningMode', () => {
    const wgt = { isWgt: true, isTpk: false };
    const tpk = { isWgt: false, isTpk: true };
    it('Tizen 7+ always uses the Samsung certificate', () => {
        for (const pkg of [wgt, tpk]) for (const isSigned of [true, false]) {
            assert.equal(chooseSigningMode(true, { ...pkg, isSigned }), 'samsung');
        }
        assert.equal(chooseSigningMode(true, null), 'samsung');
    });
    it('below 7, signed packages stay as they are', () => {
        assert.equal(chooseSigningMode(false, { ...wgt, isSigned: true }), 'none');
        assert.equal(chooseSigningMode(false, { ...tpk, isSigned: true }), 'none');
    });
    it('below 7, an unsigned .wgt is signed', () => assert.equal(chooseSigningMode(false, { ...wgt, isSigned: false }), 'local'));
    it('below 7, an unsigned .tpk is refused', () => assert.equal(chooseSigningMode(false, { ...tpk, isSigned: false }), 'unsignedTpk'));
});

function certificatesIn(xml) {
    return [...xml.matchAll(/<X509Certificate>([^<]+)</g)].map(m => new crypto.X509Certificate(Buffer.from(m[1], 'base64')));
}

describe('signing key', () => {
    let signed;
    let firstKey;
    before(async () => {
        const [a, b] = await Promise.all([signingKey.getLocalCertificates(), signingKey.getLocalCertificates()]);
        assert.equal(a.authorCert, b.authorCert, 'parallel installs share one key');
        firstKey = signingKey.readSigningKey();
        signed = await JSZip.loadAsync(await resignPackage(a, await zip(WGT)));
    });

    it('signs a package that never had a signature', async () => {
        assert.deepEqual(Object.keys(signed.files).filter(f => !signed.files[f].dir).sort(), ['author-signature.xml', 'config.xml', 'js/ä b.js', 'signature1.xml']);
        const author = await signed.file('author-signature.xml').async('string');
        const distributor = await signed.file('signature1.xml').async('string');
        const digest = crypto.createHash('sha512').update(WGT['config.xml']).digest('base64');
        assert.ok(author.replace(/\n/g, '').includes(digest));
        assert.ok(distributor.includes('URI="author-signature.xml"'));
        assert.match(certificatesIn(distributor)[0].subject, /Tizen Public Distributor Signer/);
    });

    it('the author certificate comes from the Tizen CA and ends with it', async () => {
        const [author, ca] = certificatesIn(await signed.file('author-signature.xml').async('string'));
        assert.match(ca.subject, /Tizen Developers CA/);
        assert.ok(author.verify(ca.publicKey));
        assert.ok(author.checkIssued(ca));
        // Otherwise TVs would refuse it once the CA has ended.
        assert.equal(author.validTo, ca.validTo);
        assert.ok(new Date(author.validFrom) >= new Date(ca.validFrom));
    });

    it('is reused and survives deleting the Samsung certificate', async () => {
        writeConfig({ authorCert: 'x', distributorCert: 'x', password: 'x' });
        assert.ok(deleteConfig().success);
        assert.deepEqual(await signingKey.getOrCreateSigningKey(), firstKey);
    });

    it('is readable by the owner only', { skip: process.platform === 'win32' }, () => {
        assert.equal(fs.statSync(signingKey.KEY_PATH).mode & 0o777, 0o600);
    });

    it('a damaged key file is an error and is never replaced', async () => {
        fs.writeFileSync(signingKey.KEY_PATH, '{"authorCert":');
        await assert.rejects(signingKey.getOrCreateSigningKey(), { i18nKey: 'errors.signingKeyUnreadable' });
        assert.equal(fs.readFileSync(signingKey.KEY_PATH, 'utf8'), '{"authorCert":');
    });

    it('restores from a backup, but replaces another key only when told to', async () => {
        assert.equal(signingKey.restoreSigningKey(firstKey, false), 'exists');
        assert.equal(signingKey.restoreSigningKey(firstKey, true), 'saved');
        assert.deepEqual(signingKey.readSigningKey(), firstKey);
        assert.equal(signingKey.restoreSigningKey(firstKey, false), 'saved');
        fs.unlinkSync(signingKey.KEY_PATH);
        const other = await signingKey.getOrCreateSigningKey();
        assert.equal(signingKey.restoreSigningKey(firstKey, false), 'exists');
        assert.deepEqual(signingKey.readSigningKey(), other);
    });

    it('refuses damaged or foreign keys from a backup', () => {
        const p12 = forge.util.decode64(firstKey.authorCert);
        assert.equal(signingKey.restoreSigningKey(null, true), 'invalid');
        assert.equal(signingKey.restoreSigningKey({ authorCert: firstKey.authorCert, password: 'wrong' }, true), 'invalid');
        assert.equal(signingKey.restoreSigningKey({ authorCert: forge.util.encode64(p12.slice(0, -40)), password: firstKey.password }, true), 'invalid');
    });
});
