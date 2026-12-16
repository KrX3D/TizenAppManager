// Creates a signing key and signs an unsigned .wgt with the Node version that
// runs this script. CI runs it with Node 4.4.3, the Node of Tizen 5.5, so only
// syntax that version knows is used here.
// Usage: node check-node4-signing.js <transpiled service folder>
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const service = path.resolve(process.argv[2]);
// Node 4 has no mkdtempSync.
process.env.HOME = path.join(os.tmpdir(), 'node4-signing-' + process.pid);
fs.mkdirSync(process.env.HOME);

require(path.join(service, 'utils/bufferFrom.js'));
const JSZip = require(path.join(service, 'node_modules/jszip'));
const signing = require(path.join(service, 'utils/packageSigning.js'));
const signingKey = require(path.join(service, 'utils/localSigningKey.js'));
const resignPackage = require(path.join(service, 'utils/SamsungCertificateCreation.js')).resignPackage;

function check(ok, message) {
    if (!ok) throw new Error(message);
}

const wgt = new JSZip();
wgt.file('config.xml', '<widget/>');
wgt.file('js/app.js', 'app');

wgt.generateAsync({ type: 'nodebuffer' })
    .then(function (unsigned) {
        return signing.inspectPackage(unsigned).then(function (info) {
            check(signing.chooseSigningMode(false, info) === 'local', 'an unsigned .wgt should be signed');
            return signingKey.getLocalCertificates();
        }).then(function (certificates) {
            return resignPackage(certificates, unsigned);
        });
    })
    .then(signing.inspectPackage)
    .then(function (info) {
        check(signing.chooseSigningMode(false, info) === 'none', 'the package should be signed now');
        check(signingKey.readSigningKey(), 'the signing key should be saved');
        console.log('OK signed a .wgt on Node ' + process.version);
    })
    .catch(function (err) {
        console.error(err.stack || err);
        process.exit(1);
    });
