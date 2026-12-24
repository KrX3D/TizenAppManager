"use strict";

// The page on port 4794 that takes the Samsung sign-in and starts the
// certificate creation. The port is only open while a certificate is needed:
// from open() until close(), or until the time is up.
const { isLoopback, isAllowedCertificateRequest } = require('./requestGuard.js');
const AccessInfoHTMLPage = require('./HTMLPage.js');

const OPEN_MS = 30 * 60 * 1000;

function parseAccessInfo(body) {
    try {
        const info = JSON.parse(body.code);
        return info && info.access_token && info.userId ? info : null;
    } catch (_) {
        return null;
    }
}

// options.checkPin(req, res) answers a wrong PIN itself and returns false.
// options.onAccessInfo(info, res) gets the parsed Samsung answer.
function createCertificatePage(options) {
    const express = require('express');
    const app = express();
    let server = null;
    let timer = null;

    app.use((req, res, next) => {
        // Otherwise a kept-alive connection would outlive close().
        res.set('Connection', 'close');
        if (isLoopback(req.socket.remoteAddress) && !isAllowedCertificateRequest(req)) {
            return res.status(403).send('Requests from other websites are not allowed.');
        }
        next();
    });
    app.use(express.urlencoded({ extended: false }));
    app.use((req, res) => {
        if (req.method !== 'POST') return res.send(AccessInfoHTMLPage);
        if (!options.checkPin(req, res)) return;
        const info = parseAccessInfo(req.body);
        if (!info) return res.status(400).json({ code: 'badAccessInfo', error: 'That is not the answer from the Samsung sign-in.' });
        options.onAccessInfo(info, res);
    });

    function close() {
        clearTimeout(timer);
        if (server) server.close();
        server = null;
    }

    function open() {
        clearTimeout(timer);
        timer = setTimeout(close, options.openMs || OPEN_MS);
        if (server) return server;
        const opened = app.listen(options.port);
        opened.on('error', err => {
            console.error('Certificate page:', err.message);
            if (server === opened) close();
        });
        server = opened;
        return server;
    }

    return { open, close };
}

module.exports = { createCertificatePage };
