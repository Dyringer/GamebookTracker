import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';
import { readFileSync, renameSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = import.meta.dirname;

function readVersion(): string {
  try {
    return readFileSync(resolve(rootDir, '..', 'VERSION'), 'utf-8').trim();
  } catch {
    return '0.0';
  }
}

function readCommitHash(): string {
  try {
    const hash = execSync('git rev-parse --short HEAD', { cwd: rootDir }).toString().trim();
    const dirty = execSync('git status --porcelain', { cwd: rootDir }).toString().trim().length > 0;
    return dirty ? `${hash}-dirty` : hash;
  } catch {
    return 'dev';
  }
}

function buildInfoStamp(): Plugin {
  return {
    name: 'build-info-stamp',
    transformIndexHtml(html) {
      const stamp = `v${readVersion()} · ${readCommitHash()}`;
      return html.replace('__BUILD_INFO__', stamp);
    },
  };
}

function renameToGameTrackerHtml(): Plugin {
  return {
    name: 'rename-to-game-tracker-html',
    closeBundle() {
      const from = resolve(rootDir, 'dist/index.html');
      const to = resolve(rootDir, 'dist/game_tracker.html');
      if (existsSync(from)) renameSync(from, to);
    },
  };
}

export default defineConfig({
  plugins: [buildInfoStamp(), viteSingleFile(), renameToGameTrackerHtml()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
