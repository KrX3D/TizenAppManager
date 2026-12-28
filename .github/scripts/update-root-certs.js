// Writes the root certificates this Node version carries (Mozilla's list) to
// the service. update-packages.yaml runs it weekly with the newest Node 24.
'use strict';
const fs = require('fs');
const path = require('path');
const tls = require('tls');

const file = path.join(__dirname, '../../client/services/app-manager-service/root-certs/roots.pem');
// The bundled list, not the one of the system. Sorted for small diffs.
fs.writeFileSync(file, tls.rootCertificates.slice().sort().join('\n') + '\n');
console.log(tls.rootCertificates.length + ' root certificates written');
