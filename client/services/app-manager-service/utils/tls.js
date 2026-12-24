"use strict";

const https = require('https');
const { readFileSync } = require('fs');
const { join } = require('path');

// Hosts whose certificates are not checked. svdca.samsungqbe.com had an
// expired certificate Samsung never fixed, and the Samsung certificate flow
// also downloads from download.tizen.org, which older TVs could not verify.
// Every other host, including api.github.com with the saved GitHub token,
// keeps normal certificate checks.
const RELAXED_HOSTS = ['svdca.samsungqbe.com', 'download.tizen.org'];

function hostOf(options) {
    const host = String(options.servername || options.hostname || options.host || '').toLowerCase();
    return host.replace(/:\d+$/, '');
}

// The tizen library calls node-fetch without an agent, so its requests use
// https.globalAgent. Patch that instance: replacing https.globalAgent does not
// work on Node 4 (Tizen 5.5), where https.request keeps its own reference.
function scopeCertBypassToHosts(hosts, agent) {
    agent = agent || https.globalAgent;
    if (agent.__certBypassHosts) return;
    agent.__certBypassHosts = hosts;
    const original = agent.createConnection;
    agent.createConnection = function (options) {
        const args = Array.prototype.slice.call(arguments);
        if (options && typeof options === 'object' && hosts.indexOf(hostOf(options)) !== -1) {
            args[0] = Object.assign({}, options, { rejectUnauthorized: false });
        }
        return original.apply(this, args);
    };
}

function isCertError(err) {
    const msg = String(err && err.message || err);
    return /certificate|unable to get local issuer|self signed|unable to verify/i.test(msg);
}

// The TVs' Node versions (4.4.3 and 12.16.3) do not know newer roots such as
// ISRG Root X1, which GitHub's download hosts use, so current ones are shipped.
const ROOT_CERTS = readFileSync(join(__dirname, '../root-certs/roots.pem'), 'utf8')
    .match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);

// node-fetch asks this again for every redirect.
function agentFor(tlsOptions) {
    const agent = new https.Agent(tlsOptions);
    return url => url.protocol === 'https:' ? agent : undefined;
}

function fetchChecked(fetch, url, options) {
    return fetch(url, Object.assign({}, options, { agent: agentFor({ ca: ROOT_CERTS }) }));
}

// Without certificate checks: only for downloads that are verified in another
// way, or after the user agreed. Never with secrets.
function fetchUnchecked(fetch, url, options) {
    console.warn('[TLS] Certificate not checked for:', url);
    return fetch(url, Object.assign({}, options, { agent: agentFor({ rejectUnauthorized: false }) }));
}

module.exports = {
    RELAXED_HOSTS,
    scopeCertBypassToHosts,
    isCertError,
    fetchChecked,
    fetchUnchecked
};
