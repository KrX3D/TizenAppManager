// A stalled connection has to end in an error, not in an endless "downloading".
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { join } = require('path');

const { createFetch } = require(join(__dirname, '../../client/services/app-manager-service/utils/fetch.js'));

describe('fetch with time limits', () => {
    let server, base;
    before(() => new Promise(resolve => {
        server = http.createServer((req, res) => {
            if (req.url === '/silent') return;
            res.write('first');
            if (req.url === '/slow') setTimeout(() => res.end('second'), 400);
        });
        server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
    }));
    after(() => { server.closeAllConnections(); server.close(); });

    it('fails when the server never answers', { timeout: 5000 }, async () => {
        await assert.rejects(createFetch(100, 5000)(base + '/silent'), { type: 'request-timeout' });
    });
    it('fails when the download stalls', { timeout: 5000 }, async () => {
        const res = await createFetch(5000, 100)(base + '/stalled');
        await assert.rejects(res.buffer(), { type: 'body-timeout' });
    });
    it('gives the download more time than the answer', { timeout: 5000 }, async () => {
        const res = await createFetch(200, 5000)(base + '/slow');
        assert.equal(String(await res.buffer()), 'firstsecond');
    });
});
