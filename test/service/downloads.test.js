// A release file may only be loaded without a certificate check when its
// digest is known; the digest itself always comes over a checked connection.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const { X509Certificate } = require('crypto');
const { join } = require('path');
const fs = require('fs');

const service = join(__dirname, '../../client/services/app-manager-service');
const { fetchAsset } = require(join(service, 'utils/GitHubAPI.js'));
const forge = require(join(service, 'node_modules/node-forge'));

function selfSigned() {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date(Date.now() - 60000);
    cert.validity.notAfter = new Date(Date.now() + 86400000);
    cert.setSubject([{ name: 'commonName', value: 'localhost' }]);
    cert.setIssuer(cert.subject.attributes);
    cert.setExtensions([{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }] }]);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    return { key: forge.pki.privateKeyToPem(keys.privateKey), cert: forge.pki.certificateToPem(cert) };
}

describe('fetchAsset with a certificate that cannot be checked', () => {
    let server, url;
    before(() => new Promise(resolve => {
        server = https.createServer(selfSigned(), (req, res) => res.end('package'));
        server.listen(0, '127.0.0.1', () => { url = `https://127.0.0.1:${server.address().port}/app.wgt`; resolve(); });
    }));
    after(() => { server.closeAllConnections(); server.close(); });

    it('goes on when the digest is known', async () => {
        const res = await fetchAsset({ browser_download_url: url, digest: 'sha256:' + 'a'.repeat(64) });
        assert.equal(await res.text(), 'package');
    });
    it('stops without a usable digest', async () => {
        for (const digest of [undefined, null, '', 'sha256:short', 'md5:' + 'a'.repeat(64)]) {
            await assert.rejects(fetchAsset({ browser_download_url: url, digest }), { i18nKey: 'errors.certificateCheck' });
        }
    });
});

describe('root-certs/roots.pem', () => {
    const roots = fs.readFileSync(join(service, 'root-certs/roots.pem'), 'utf8').match(/-----BEGIN[^]+?-----END CERTIFICATE-----/g).map(pem => new X509Certificate(pem));
    it('has the roots GitHub uses', () => {
        for (const name of ['CN=ISRG Root X1', 'CN=USERTrust ECC Certification Authority']) {
            assert.ok(roots.some(cert => cert.subject.split('\n').includes(name)), name);
        }
    });
});
