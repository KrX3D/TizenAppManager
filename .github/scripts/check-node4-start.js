// Starts the service bundle with the Node version that runs this script and
// asks it for its state. CI runs it with Node 4.4.3, the Node of Tizen 5.5: an
// updated package can parse there and still fail when it is loaded.
// Usage: node check-node4-start.js <dist/index.js>
'use strict';
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

// Node 4 has no mkdtempSync.
process.env.HOME = path.join(os.tmpdir(), 'node4-start-' + process.pid);
fs.mkdirSync(process.env.HOME);

function fail(err) {
    console.error(err && err.stack || err);
    process.exit(1);
}
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

// The service takes this for a Tizen 5.5 TV.
global.tizen = { systeminfo: { getCapability: function () { return '5.5'; } } };
require(path.resolve(process.argv[2])).onStart();

setTimeout(function () {
    http.get({ host: '127.0.0.1', port: 8091, path: '/remote/api/state' }, function (res) {
        let body = '';
        res.on('data', function (chunk) { body += chunk; });
        res.on('end', function () {
            if (res.statusCode !== 200 || JSON.parse(body).tv.isTV !== true) fail(new Error('unexpected answer ' + res.statusCode + ': ' + body));
            console.log('OK service starts and answers on Node ' + process.version);
            process.exit(0);
        });
    }).on('error', fail);
}, 1500);
