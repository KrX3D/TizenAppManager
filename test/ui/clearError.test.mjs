// Starting something new removes the error of the last attempt.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.WebSocket = class { send() {} };
globalThis.location = { reload() {} };
const { default: Client, Events } = await import('../../client/ui/src/components/WebSocketClient.js');

function dispatchedBy(data) {
    const actions = [];
    new Client({ dispatch: action => actions.push(action) }).send(data);
    return actions;
}

describe('Client.send', () => {
    it('clears the error for a new install, file or connection', () => {
        for (const type of [Events.InstallPackage, Events.InstallFile, Events.ConnectToTV]) {
            assert.deepEqual(dispatchedBy({ type, payload: {} }), [{ type: 'SET_ERROR', payload: { message: null, disappear: false } }]);
        }
    });
    it('keeps the error for background messages', () => {
        // DeleteConfiguration follows a certificate error by itself.
        for (const type of [Events.DeleteConfiguration, Events.RemoteSources, Events.GitHubTokenAddress]) {
            assert.deepEqual(dispatchedBy({ type, payload: {} }), []);
        }
    });
});
