"use strict";

// Node 4.4.3 (Tizen 5.5) has no real Buffer.from: it inherits
// Uint8Array.from, which throws for strings. The tizen library needs it to
// sign packages. Must be required before anything else.
if (Buffer.from === Uint8Array.from) {
    // The inherited property is read-only, so a plain assignment throws.
    Object.defineProperty(Buffer, 'from', {
        configurable: true,
        writable: true,
        value: function (value, encodingOrOffset, length) {
            if (typeof value === 'number') throw new TypeError('"value" argument must not be a number');
            return new Buffer(value, encodingOrOffset, length);
        }
    });
}
