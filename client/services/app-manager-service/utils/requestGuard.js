"use strict";

// Requests from the device itself need no PIN, but a website open in its
// browser also connects from 127.0.0.1. These checks keep such pages out.

function isLoopback(addr) {
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

const LOCAL_HOST = '(localhost|127\\.0\\.0\\.1|\\[::1\\])(:\\d+)?$';
const LOCAL_HOST_RE = new RegExp('^' + LOCAL_HOST, 'i');
const LOCAL_ORIGIN_RE = new RegExp('^https?://' + LOCAL_HOST, 'i');

// A page can point its own domain at 127.0.0.1 (DNS rebinding); the Host
// header still names that domain.
function hasLocalHost(req) {
    return LOCAL_HOST_RE.test(String(req.headers.host || ''));
}

// Plain HTTP from the device: only our own pages send an Origin.
function isAllowedLocalRequest(req) {
    const origin = req.headers.origin;
    return hasLocalHost(req) && (!origin || LOCAL_ORIGIN_RE.test(origin));
}

// Port 4794: the Samsung sign-in of the desktop build sends its answer as a
// form from samsung.com to localhost. "null" is allowed because browsers send
// it for such a form after a redirect or with a strict referrer policy.
const SAMSUNG_ORIGIN_RE = /^https:\/\/([\w-]+\.)*samsung\.com$/i;
function isAllowedCertificateRequest(req) {
    const origin = req.headers.origin;
    return isAllowedLocalRequest(req) ||
        (hasLocalHost(req) && (origin === 'null' || SAMSUNG_ORIGIN_RE.test(origin)));
}

// The TV app is no website: its Origin is not http(s), and which value it is
// ("file://", "null", none) depends on the TV. So only websites are refused.
// "null" stays open for sandboxed pages until the TVs' values are known.
function isAllowedUpgrade(req) {
    const origin = String(req.headers.origin || '');
    return isLoopback(req.socket.remoteAddress) && hasLocalHost(req) &&
        (!/^https?:/i.test(origin) || LOCAL_ORIGIN_RE.test(origin));
}

// The check runs before the ws library sees the request: ws 4 (Node 4.4.3)
// crashes the process on an upgrade without an Upgrade header, which Node
// drops when a request has too many headers (CVE-2024-37890).
function createWebSocketServer(WebSocket, httpServer) {
    const wsServer = new WebSocket.Server({ noServer: true });
    httpServer.on('upgrade', (req, socket, head) => {
        socket.on('error', () => {});
        if (!req.headers.upgrade || !isAllowedUpgrade(req)) return socket.destroy();
        wsServer.handleUpgrade(req, socket, head, ws => wsServer.emit('connection', ws, req));
    });
    return wsServer;
}

module.exports = { isLoopback, isAllowedLocalRequest, isAllowedCertificateRequest, createWebSocketServer };
