"use strict";

const nodeFetch = require('node-fetch');

// node-fetch has no time limit of its own: a stalled connection would leave
// the UI on "downloading" forever.
const ANSWER_TIMEOUT_MS = 30000;
const BODY_TIMEOUT_MS = 300000; // whole download, large packages on slow Wi-Fi

function createFetch(answerMs, bodyMs) {
    return (url, options) => nodeFetch(url, Object.assign({ timeout: answerMs }, options)).then(res => {
        // node-fetch uses the same value for the body, unless it is changed here.
        res.timeout = bodyMs;
        return res;
    });
}

module.exports = createFetch(ANSWER_TIMEOUT_MS, BODY_TIMEOUT_MS);
module.exports.createFetch = createFetch;
