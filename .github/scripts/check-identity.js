#!/usr/bin/env node
// Fails when the app's Tizen identity changes by accident.
//
// 1. client/config.xml, the service's utils/selfIdentity.js, the UI's
//    knownApps.js and the service ID suffix in app.jsx must agree.
// 2. Against the newest release tag with the same major version, the
//    package ID, app ID, service IDs and widget id must be unchanged. Only a
//    new major version may change them, and then 1.x users need a fresh
//    install: a changed app ID inside the same package left a dead app entry
//    on a Tizen 5.5 TV (1.1.69 -> 2.0.0 test build).
'use strict';
const { execSync } = require('child_process');
const { readFileSync } = require('fs');
const { join } = require('path');

const ROOT = join(__dirname, '..', '..');

function readIdentity(xml) {
    const attr = (re) => { const m = re.exec(xml); return m ? m[1] : ''; };
    const services = [];
    const serviceRe = /<tizen:service\s+[^>]*\bid="([^"]+)"/g;
    let m;
    while ((m = serviceRe.exec(xml))) services.push(m[1]);
    return {
        version: attr(/<widget\b[^>]*\bversion="([^"]+)"/),
        widgetId: attr(/<widget\b[^>]*\bid="([^"]+)"/),
        packageId: attr(/<tizen:application\b[^>]*\bpackage="([^"]+)"/),
        appId: attr(/<tizen:application\b[^>]*\bid="([^"]+)"/),
        serviceIds: services.sort()
    };
}

function major(version) { return parseInt(String(version).split('.')[0], 10); }

// Returns a list of problems; empty when the identity is fine.
function compareWithRelease(current, released, tag) {
    if (!released) return [];
    if (major(current.version) !== major(released.version)) return [];
    const problems = [];
    ['widgetId', 'packageId', 'appId'].forEach(key => {
        if (current[key] !== released[key]) problems.push(`${key} changed from "${released[key]}" (${tag}) to "${current[key]}". Only a new major version may change it.`);
    });
    if (current.serviceIds.join(',') !== released.serviceIds.join(',')) {
        problems.push(`service IDs changed from "${released.serviceIds.join(', ')}" (${tag}) to "${current.serviceIds.join(', ')}". Only a new major version may change them.`);
    }
    return problems;
}

function checkSources(identity, files) {
    const problems = [];
    const self = /packageId:\s*'([^']+)'[\s\S]*?appId:\s*'([^']+)'[\s\S]*?serviceId:\s*'([^']+)'/.exec(files.selfIdentity);
    if (!self) problems.push('utils/selfIdentity.js: SELF not found.');
    else {
        if (self[1] !== identity.packageId) problems.push(`selfIdentity.js packageId "${self[1]}" != config.xml "${identity.packageId}"`);
        if (self[2] !== identity.appId) problems.push(`selfIdentity.js appId "${self[2]}" != config.xml "${identity.appId}"`);
        if (identity.serviceIds.indexOf(self[3]) === -1) problems.push(`selfIdentity.js serviceId "${self[3]}" not in config.xml`);
    }
    const known = /key:\s*'APP_MANAGER'[^}]*pkgId:\s*'([^']+)',\s*appName:\s*'([^']+)'/.exec(files.knownApps);
    if (!known || known[1] + '.' + known[2] !== identity.appId) problems.push(`knownApps.js APP_MANAGER does not match app ID "${identity.appId}"`);
    const suffix = /pkgId \+ '(\.[^']+)'/.exec(files.appJsx);
    if (!suffix || identity.serviceIds.indexOf(identity.packageId + suffix[1]) === -1) problems.push('app.jsx service ID suffix does not match config.xml');
    return problems;
}

function latestTag(cwd) {
    const out = execSync('git tag --list "v*" --sort=-v:refname', { cwd, encoding: 'utf8' });
    return out.split('\n').map(s => s.trim()).filter(t => /^v\d+\.\d+\.\d+$/.test(t))[0] || '';
}

function main() {
    const read = p => readFileSync(join(ROOT, p), 'utf8');
    const identity = readIdentity(read('client/config.xml'));
    const problems = checkSources(identity, {
        selfIdentity: read('client/services/app-manager-service/utils/selfIdentity.js'),
        knownApps: read('client/ui/src/utils/knownApps.js'),
        appJsx: read('client/ui/src/app.jsx')
    });
    const tag = latestTag(ROOT);
    let released = null;
    if (!tag) console.log('No release tag found; skipping the release comparison.');
    else {
        try { released = readIdentity(execSync(`git show ${tag}:client/config.xml`, { cwd: ROOT, encoding: 'utf8' })); }
        catch (err) { problems.push(`Could not read client/config.xml at ${tag}: ${err.message}`); }
    }
    problems.push.apply(problems, compareWithRelease(identity, released, tag));
    if (problems.length) {
        problems.forEach(p => console.log(`::error title=App identity::${p}`));
        process.exit(1);
    }
    console.log(`Identity OK: ${identity.packageId} / ${identity.appId} / ${identity.serviceIds.join(', ')} (version ${identity.version}, last release ${tag || 'none'}).`);
}

if (require.main === module) main();
module.exports = { readIdentity, compareWithRelease, checkSources };
