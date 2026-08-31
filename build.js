#!/usr/bin/env node
// Merges src/ (index.html + css/ + js/ + vendor/) into a single dist/game_tracker.html
// so the app can still be shipped/opened as one file, while src/ stays split for development.

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SRC_DIR = path.join(__dirname, 'src');
const DIST_DIR = path.join(__dirname, 'dist');
const OUTPUT_FILE = path.join(DIST_DIR, 'game_tracker.html');

function read(relPath) {
    return fs.readFileSync(path.join(SRC_DIR, relPath), 'utf8');
}

function readVersion() {
    try {
        return fs.readFileSync(path.join(__dirname, 'VERSION'), 'utf8').trim();
    } catch (err) {
        return '0.0';
    }
}

function git(args) {
    return execSync(`git -c safe.directory=* ${args}`, { cwd: __dirname }).toString().trim();
}

function readCommitHash() {
    try {
        const hash = git('rev-parse --short HEAD');
        const isDirty = git('status --porcelain').length > 0;
        return isDirty ? `${hash}-dirty` : hash;
    } catch (err) {
        return 'unknown';
    }
}

function main() {
    let html = read('index.html');

    // Stamp the build info shown in the main menu with the real version + commit hash.
    const version = readVersion();
    const commitHash = readCommitHash();
    html = html.replace(
        /<div id="buildInfo" class="build-info">[^<]*<\/div>/,
        `<div id="buildInfo" class="build-info">v${version} · ${commitHash}</div>`
    );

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

    // Inline all local <script src="js/xxx.js"> / <script src="i18n/xxx.js"> tags, in the order
    // they appear, concatenated into a single <script> block so they share one global scope
    // (same as before the split). Order matters: i18n/js modules must stay in declaration order.
    const scriptTagPattern = /<script src="((?:js|i18n)\/[\w-]+\.js)"><\/script>/g;
    const modulePaths = [];
    let match;
    while ((match = scriptTagPattern.exec(html)) !== null) {
        modulePaths.push(match[1]);
    }

    if (modulePaths.length === 0) {
        throw new Error('No local <script> tags found in src/index.html — nothing to merge.');
    }

    const mergedJs = modulePaths
        .map(relPath => read(relPath))
        .join('\n');

    // Replace the whole run of local script tags with one inlined <script> block.
    const allTagsPattern = /(<script src="(?:js|i18n)\/[\w-]+\.js"><\/script>\s*)+/;
    html = html.replace(allTagsPattern, () => `<script>\n${mergedJs}\n</script>\n`);

    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, html, 'utf8');

    const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
    console.log(`Built ${path.relative(__dirname, OUTPUT_FILE)} (${sizeKb} KB) from ${modulePaths.length} JS modules. Version v${version} · ${commitHash}.`);
}

main();
