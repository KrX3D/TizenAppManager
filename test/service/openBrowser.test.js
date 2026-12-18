// Desktop: the service opens the installer page in the default browser.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('path');

const { openBrowser, browserCommand } = require(join(__dirname, '../../client/services/app-manager-service/utils/openBrowser.js'));
const URL = 'http://localhost:8091/ui/dist/index.html';

describe('openBrowser', () => {
    it('uses the opener of each platform', () => {
        assert.deepEqual(browserCommand('win32', URL), { cmd: 'cmd', args: ['/c', 'start', '""', URL] });
        assert.deepEqual(browserCommand('darwin', URL), { cmd: 'open', args: [URL] });
        assert.deepEqual(browserCommand('linux', URL), { cmd: 'xdg-open', args: [URL] });
        assert.deepEqual(browserCommand('android', URL), { cmd: 'termux-open-url', args: [URL] });
    });
    it('does nothing with TAM_NO_BROWSER=1', () => {
        assert.equal(openBrowser(URL, { TAM_NO_BROWSER: '1' }), false);
    });
});
