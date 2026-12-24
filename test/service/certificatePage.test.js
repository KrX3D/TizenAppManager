// Port 4794 replaces the Samsung certificate: closed unless one is needed,
// PIN from the network, and the desktop sign-in through localhost must work.
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { once } = require('events');

const service = path.join(__dirname, '../../client/services/app-manager-service');
const { createCertificatePage } = require(path.join(service, 'utils/certificatePage.js'));

const lanIp = [].concat(...Object.values(os.networkInterfaces())).filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address)[0];
const SAMSUNG_ANSWER = JSON.stringify({ access_token: 'token', userId: 'user', inputEmailID: 'a@b.c' });

describe('certificate page', () => {
    let page, port, received;
    const start = async openMs => {
        page = createCertificatePage({
            port: 0,
            openMs,
            checkPin: (req, res) => {
                if (/^127\.|::1$|::ffff:127\./.test(req.socket.remoteAddress) || req.body.pin === '123456') return true;
                res.status(403).json({ code: 'pin' });
                return false;
            },
            onAccessInfo: (info, res) => { received.push(info); res.send('created'); }
        });
        const server = page.open();
        await once(server, 'listening');
        port = server.address().port;
        return server;
    };
    beforeEach(() => { received = []; return start(); });
    afterEach(() => page.close());

    const request = (method, host, headers, fields) => new Promise((resolve, reject) => {
        const req = http.request({ host, port, method, path: '/signin/callback', agent: false, headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, headers) }, res => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => resolve({ status: res.statusCode, body }));
        });
        req.on('error', reject);
        req.end(fields ? String(new URLSearchParams(fields)) : '');
    });
    const local = origin => Object.assign({ Host: 'localhost:4794' }, origin && { Origin: origin });

    it('takes the desktop sign-in through localhost without a PIN', async () => {
        for (const origin of ['https://account.samsung.com', 'https://us.account.samsung.com', 'null', 'http://localhost:4794', '']) {
            assert.equal((await request('POST', '127.0.0.1', local(origin), { code: SAMSUNG_ANSWER })).body, 'created', origin);
        }
        assert.equal(received.length, 5);
        assert.equal(received[0].access_token, 'token');
    });
    it('refuses other websites and foreign host names on the device', async () => {
        for (const headers of [local('https://evil.example'), local('https://samsung.com.evil.example'), local('https://evilsamsung.com'), { Host: 'evil.example:4794' }]) {
            assert.equal((await request('POST', '127.0.0.1', headers, { code: SAMSUNG_ANSWER })).status, 403);
        }
        assert.equal(received.length, 0);
    });
    it('needs the PIN from the network', { skip: !lanIp && 'no network address' }, async () => {
        assert.equal((await request('GET', lanIp)).status, 200);
        assert.equal((await request('POST', lanIp, {}, { code: SAMSUNG_ANSWER })).status, 403);
        assert.equal((await request('POST', lanIp, {}, { code: SAMSUNG_ANSWER, pin: '000000' })).status, 403);
        assert.equal(received.length, 0);
        assert.equal((await request('POST', lanIp, {}, { code: SAMSUNG_ANSWER, pin: '123456' })).status, 200);
        assert.equal(received.length, 1);
    });
    it('answers 400 to something else than the Samsung answer', async () => {
        for (const fields of [{}, { code: 'no json' }, { code: 'null' }, { code: '{}' }]) {
            assert.equal((await request('POST', '127.0.0.1', local(), fields)).status, 400);
        }
    });
    it('closes the port, can open it again, and closes it by itself', async () => {
        page.close();
        await assert.rejects(request('GET', '127.0.0.1', local()), { code: 'ECONNREFUSED' });
        const server = await start(100);
        assert.equal((await request('GET', '127.0.0.1', local())).status, 200);
        if (server.listening) await once(server, 'close');
        await assert.rejects(request('GET', '127.0.0.1', local()), { code: 'ECONNREFUSED' });
    });
});

describe('certificate file', () => {
    it('is readable by the app only and keeps the replaced certificate', { skip: process.platform === 'win32' }, () => {
        const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tam-config-'));
        const script = `
            const c = require(${JSON.stringify(path.join(service, 'utils/configuration.js'))});
            const fs = require('fs');
            c.backupConfig();
            c.writeConfig({ authorCert: 'old' });
            fs.chmodSync(c.CONFIG_PATH, 0o666);
            c.backupConfig();
            c.writeConfig({ authorCert: 'new' });
            const show = p => [JSON.parse(fs.readFileSync(p)).authorCert, (fs.statSync(p).mode & 0o777).toString(8)];
            console.log(JSON.stringify([show(c.CONFIG_PATH), show(c.CONFIG_PATH + '.bak')]));`;
        const out = require('child_process').execFileSync(process.execPath, ['-e', script], { env: Object.assign({}, process.env, { HOME: home }), encoding: 'utf8' });
        assert.deepEqual(JSON.parse(out), [['new', '600'], ['old', '600']]);
    });
});
