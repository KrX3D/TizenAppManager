"use strict";

const { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } = require('fs');
const { randomBytes } = require('crypto');
const { homedir } = require('os');
const { join } = require('path');
const forge = require('node-forge');
const { moveLegacyFile } = require('./legacyFile.js');

// The author key for unsigned .wgt files on TVs below Tizen 7. The TV accepts
// an update only when its author key matches the installed app, so this key is
// created once and kept. It has its own file because the Samsung certificate
// config gets deleted on certificate errors.
const KEY_PATH = join(homedir(), 'share', 'tizenAppManagerSigningKey.json');
// Name before v2.0.0.
moveLegacyFile(join(homedir(), 'share', 'tizenbrewInstallerSigningKey.json'), KEY_PATH);

// Public constants of the Tizen SDK, see tizen-sdk-certs/README.md.
const CA_KEY_PASSWORD = 'tizencertificatefordevelopercaroqkfwk';
const DISTRIBUTOR_PASSWORD = 'tizenpkcs12passfordsigner';
const caCertPem = readFileSync(join(__dirname, '../tizen-sdk-certs/tizen-developer-ca.cer'), 'utf8');
const caKeyPem = readFileSync(join(__dirname, '../tizen-sdk-certs/tizen-developer-ca-privatekey.pem'), 'utf8');
const distributorP12 = readFileSync(join(__dirname, '../tizen-sdk-certs/tizen-distributor-signer.p12'));

// 1024 bits like the certificates Tizen Studio creates. Node 4.4.3 has no
// native key generation, and 2048 bits take about ten times longer there.
const KEY_BITS = 1024;

function keyError(code) {
    const err = new Error(code);
    err.i18nKey = code;
    return err;
}

function generateKeyPair() {
    return new Promise((resolve, reject) => {
        forge.pki.rsa.generateKeyPair({ bits: KEY_BITS }, (err, pair) => err ? reject(err) : resolve(pair));
    });
}

function issueAuthorCertificate(publicKey) {
    const ca = forge.pki.certificateFromPem(caCertPem);
    const cert = forge.pki.createCertificate();
    cert.publicKey = publicKey;
    // The leading 01 keeps the serial number positive.
    cert.serialNumber = '01' + randomBytes(8).toString('hex');
    // The certificate must not outlive the CA (2027-01-01). TVs check a
    // still valid author certificate against today's date, which fails once
    // the CA has ended. For an ended one they use the middle of its lifetime,
    // so that has to lie within the CA's lifetime.
    cert.validity.notBefore = new Date(Date.UTC(2020, 0, 1));
    cert.validity.notAfter = ca.validity.notAfter;
    cert.setSubject([{ name: 'commonName', value: 'TizenBrewInstaller' }]);
    cert.setIssuer(ca.subject.attributes);
    cert.setExtensions([
        { name: 'basicConstraints', cA: false },
        { name: 'keyUsage', digitalSignature: true },
        { name: 'extKeyUsage', codeSigning: true }
    ]);
    cert.sign(forge.pki.decryptRsaPrivateKey(caKeyPem, CA_KEY_PASSWORD), forge.md.sha512.create());
    return cert;
}

function createKey() {
    return generateKeyPair().then(pair => {
        const password = randomBytes(24).toString('hex');
        const p12 = forge.pkcs12.toPkcs12Asn1(pair.privateKey, [issueAuthorCertificate(pair.publicKey), caCertPem], password, { algorithm: '3des' });
        return { authorCert: forge.util.encode64(forge.asn1.toDer(p12).getBytes()), password };
    });
}

// True when the .p12 opens and its private key belongs to its certificate.
function isUsableKey(key) {
    try {
        if (!key || typeof key.authorCert !== 'string' || typeof key.password !== 'string') return false;
        const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.decode64(key.authorCert)), false, key.password);
        const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag];
        const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag];
        const ca = forge.pki.certificateFromPem(caCertPem);
        return keyBags.length === 1 && certBags.length === 2 &&
            certBags[0].cert.publicKey.n.equals(keyBags[0].key.n) &&
            ca.verify(certBags[0].cert);
    } catch (_) {
        return false;
    }
}

function hasSigningKey() {
    return existsSync(KEY_PATH);
}

// Returns null when there is no key yet. A damaged file is an error, never a
// reason to create a new key: apps signed with the old one could no longer be
// updated.
function readSigningKey() {
    if (!hasSigningKey()) return null;
    let key = null;
    try { key = JSON.parse(readFileSync(KEY_PATH, 'utf8')); } catch (_) {}
    if (!isUsableKey(key)) throw keyError('errors.signingKeyUnreadable');
    return { authorCert: key.authorCert, password: key.password };
}

function writeSigningKey(key) {
    try {
        const dir = join(homedir(), 'share');
        if (!existsSync(dir)) mkdirSync(dir);
        // Write and rename, so a power cut cannot leave half a key behind.
        writeFileSync(KEY_PATH + '.tmp', JSON.stringify({ authorCert: key.authorCert, password: key.password }), { mode: 0o600 });
        renameSync(KEY_PATH + '.tmp', KEY_PATH);
    } catch (err) {
        console.error('Saving the signing key failed:', err.code);
        throw keyError('errors.signingKeyNotSaved');
    }
}

// Two installs at the same time must not create two keys.
let pendingKey = null;
function getOrCreateSigningKey() {
    if (pendingKey) return pendingKey;
    pendingKey = Promise.resolve().then(() => readSigningKey() || createKey().then(key => {
        writeSigningKey(key);
        return key;
    }));
    const done = () => { pendingKey = null; };
    pendingKey.then(done, done);
    return pendingKey;
}

// From a backup: 'saved', 'invalid', or 'exists' when another key is already
// here and may not be replaced.
function restoreSigningKey(key, replace) {
    if (!isUsableKey(key)) return 'invalid';
    if (hasSigningKey() && !replace) {
        let current = null;
        try { current = readSigningKey(); } catch (_) {}
        if (!current || current.authorCert !== key.authorCert) return 'exists';
    }
    writeSigningKey(key);
    return 'saved';
}

// In the form resignPackage() takes.
function getLocalCertificates() {
    return getOrCreateSigningKey().then(key => ({
        authorCert: forge.util.decode64(key.authorCert),
        password: key.password,
        distributorCert: distributorP12.toString('binary'),
        distributorPassword: DISTRIBUTOR_PASSWORD
    }));
}

module.exports = { KEY_PATH, hasSigningKey, readSigningKey, getOrCreateSigningKey, restoreSigningKey, getLocalCertificates };
