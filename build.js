#!/usr/bin/env node
// Merges src/ (index.html + css/ + js/ + vendor/) into a single dist/game_tracker.html
// so the app can still be shipped/opened as one file, while src/ stays split for development.

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, 'src');
const DIST_DIR = path.join(__dirname, 'dist');
const OUTPUT_FILE = path.join(DIST_DIR, 'game_tracker.html');

function read(relPath) {
    return fs.readFileSync(path.join(SRC_DIR, relPath), 'utf8');
}

function main() {
    let html = read('index.html');

    // Inline vendor script: <script src="vendor/vis-network.js"></script>
    html = html.replace(
        /<script src="vendor\/vis-network\.js"><\/script>/,
        () => `<script>\n${read('vendor/vis-network.js')}\n</script>`
    );

    // Inline stylesheet: <link rel="stylesheet" href="css/style.css">
    html = html.replace(
        /<link rel="stylesheet" href="css\/style\.css">/,
        () => `<style>\n${read('css/style.css')}\n</style>`
    );

    // Inline all js/*.js <script src="js/xxx.js"></script> tags, in the order they appear,
    // concatenated into a single <script> block so they share one global scope (same as before the split).
    const scriptTagPattern = /<script src="js\/([\w-]+)\.js"><\/script>/g;
    const jsModules = [];
    let match;
    while ((match = scriptTagPattern.exec(html)) !== null) {
        jsModules.push(match[1]);
    }

    if (jsModules.length === 0) {
        throw new Error('No js/*.js <script> tags found in src/index.html — nothing to merge.');
    }

    const mergedJs = jsModules
        .map(name => read(`js/${name}.js`))
        .join('\n');

    // Replace the whole run of js/*.js script tags with one inlined <script> block.
    const allTagsPattern = new RegExp(
        `(<script src="js\\/[\\w-]+\\.js"><\\/script>\\s*)+`
    );
    html = html.replace(allTagsPattern, () => `<script>\n${mergedJs}\n</script>\n`);

    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, html, 'utf8');

    const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
    console.log(`Built ${path.relative(__dirname, OUTPUT_FILE)} (${sizeKb} KB) from ${jsModules.length} JS modules.`);
}

main();
