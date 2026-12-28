// Port 8091 needs no PIN on the device itself, so other websites open there
// must be kept out, and a broken upgrade request must not end the service.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const { join } = require('path');
const { PassThrough } = require('stream');

const service = join(__dirname, '../../client/services/app-manager-service');
const { isAllowedLocalRequest, createWebSocketServer } = require(join(service, 'utils/requestGuard.js'));

describe('isAllowedLocalRequest', () => {
    const allowed = (host, origin) => isAllowedLocalRequest({ headers: { host, origin } });
    it('allows our own pages and tools without an Origin', () => {
        assert.equal(allowed('localhost:8091', 'http://localhost:8091'), true);
        assert.equal(allowed('127.0.0.1:8091'), true);
        assert.equal(allowed('[::1]:8091'), true);
    });
    it('refuses other websites, sandboxed pages and foreign host names', () => {
        assert.equal(allowed('localhost:8091', 'https://evil.example'), false);
        assert.equal(allowed('localhost:8091', 'http://localhost.evil.example'), false);
        assert.equal(allowed('localhost:8091', 'null'), false);
        assert.equal(allowed('evil.example:8091'), false);
        assert.equal(allowed('localhost.evil.example:8091'), false);
    });
});

// ws-old runs on Tizen 5.5 (Node 4.4.3), ws-new everywhere else.
for (const lib of ['ws-old', 'ws-new']) {
    describe(`createWebSocketServer with ${lib}`, () => {
        let server;
        before(() => new Promise(resolve => {
            server = http.createServer((req, res) => res.end('ok'));
            createWebSocketServer(require(join(service, 'node_modules', lib)), server);
            server.listen(0, '127.0.0.1', resolve);
        }));
        after(() => { server.closeAllConnections(); server.close(); });

        // Resolves with the first line of the answer, '' when refused.
        const upgrade = (headers, host = 'localhost:8091') => new Promise(resolve => {
            let line = '';
            const socket = net.connect(server.address().port, '127.0.0.1', () => {
                socket.write(`GET / HTTP/1.1\r\nHost: ${host}\r\n${headers}Connection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`);
            });
            socket.on('data', data => { line = String(data).split('\r\n')[0]; socket.destroy(); });
            socket.on('error', () => {});
            socket.on('close', () => resolve(line));
        });

        it('accepts the app', async () => {
            for (const origin of ['', 'Origin: file://\r\n', 'Origin: http://localhost:8091\r\n']) {
                assert.match(await upgrade(origin), /^HTTP\/1\.1 101 /, origin);
            }
        });
        it('refuses other websites, sandboxed pages and foreign host names', async () => {
            assert.equal(await upgrade('Origin: https://evil.example\r\n'), '');
            assert.equal(await upgrade('Origin: null\r\n'), '');
            assert.equal(await upgrade('', 'evil.example:8091'), '');
        });
        // Node 4.4.3 drops headers past a limit, so the Upgrade header can be
        // missing; newer Node versions answer 431 before that.
        it('survives an upgrade without an Upgrade header', () => {
            const socket = new PassThrough();
            const req = { method: 'GET', url: '/', headers: { host: 'localhost:8091' }, socket: { remoteAddress: '127.0.0.1' } };
            server.emit('upgrade', req, socket, Buffer.alloc(0));
            assert.equal(socket.destroyed, true);
        });
    });
}
