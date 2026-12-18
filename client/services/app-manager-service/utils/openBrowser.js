// Desktop only: open the installer page in the default browser once the
// service listens. TAM_NO_BROWSER=1 turns it off (e.g. on a headless box).
var spawn = require('child_process').spawn;

function browserCommand(platform, url) {
    if (platform === 'win32') return { cmd: 'cmd', args: ['/c', 'start', '""', url] };
    if (platform === 'darwin') return { cmd: 'open', args: [url] };
    if (platform === 'android') return { cmd: 'termux-open-url', args: [url] };
    return { cmd: 'xdg-open', args: [url] };
}

function openBrowser(url, env, platform) {
    env = env || process.env;
    if (env.TAM_NO_BROWSER === '1') return false;
    var c = browserCommand(platform || process.platform, url);
    try {
        var child = spawn(c.cmd, c.args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: c.cmd === 'cmd' });
        child.on('error', function () {}); // no browser opener: the URL is printed anyway
        child.unref();
        return true;
    } catch (_) {
        return false;
    }
}

module.exports = { openBrowser: openBrowser, browserCommand: browserCommand };
