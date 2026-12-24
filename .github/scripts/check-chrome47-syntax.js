// Parses built UI files as Chrome 47, the build target in
// client/ui/vite.config.js, would: ES2015, but without destructuring and
// default parameters, which came with Chrome 49.
// Usage: NODE_PATH=<folder with acorn> node check-chrome47-syntax.js <file>...
'use strict';
const fs = require('fs');
const acorn = require('acorn');

const TOO_NEW = ['ObjectPattern', 'ArrayPattern', 'AssignmentPattern'];

function findTooNew(node) {
    if (!node || typeof node !== 'object') return null;
    if (TOO_NEW.includes(node.type)) return node;
    for (const key of Object.keys(node)) {
        const found = findTooNew(node[key]);
        if (found) return found;
    }
    return null;
}

const files = process.argv.slice(2);
let bad = files.length ? 0 : 1;
for (const file of files) {
    try {
        const found = findTooNew(acorn.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 2015 }));
        if (found) throw new Error(`${found.type} at offset ${found.start}`);
        console.log(`OK ${file}`);
    } catch (e) {
        bad++;
        console.log(`::error::${file} does not run in Chrome 47: ${e.message}`);
    }
}
process.exit(bad ? 1 : 0);
