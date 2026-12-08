import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const TARGET_URL =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
const SOURCE_URL_ALLOWLIST = new Set([TARGET_URL]);
const BUNDLE_URL_ALLOWLIST = new Map([
  [
    TARGET_URL,
    new Set(['manifest.json', 'background.js', 'content-scripts/content.js']),
  ],
  ['https://sinhvienthehemoi.com/*', new Set(['manifest.json'])],
  ['https://github.com/wxt-dev/wxt/issues/371', new Set(['background.js'])],
  [
    'https://wxt.dev/guide/go-further/testing.html',
    new Set(['background.js']),
  ],
]);

const FORBIDDEN_API_RE =
  /\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource/;
const URL_RE = /https?:\/\/[^\s"'`<>)]+/g;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function toPosixRelative(base, file) {
  return path.relative(base, file).split(path.sep).join('/');
}

for (const dir of ['src', 'entrypoints']) {
  for (const file of walk(dir).filter((f) => /\.[jt]s$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    if (FORBIDDEN_API_RE.test(text)) {
      throw new Error('Forbidden network primitive in source: ' + file);
    }
    const urls = text.match(URL_RE) ?? [];
    for (const url of urls) {
      if (!SOURCE_URL_ALLOWLIST.has(url)) {
        throw new Error(`Unexpected URL ${url} in source: ${file}`);
      }
    }
  }
}

const bundleDir = process.argv[2] ?? '.output/chrome-mv3';
for (const file of walk(bundleDir)) {
  const rel = toPosixRelative(bundleDir, file);
  const text = readFileSync(file, 'utf8');
  if (/\.(js|html)$/.test(rel) && FORBIDDEN_API_RE.test(text)) {
    throw new Error('Forbidden network primitive in bundle: ' + rel);
  }
  const urls = text.match(URL_RE) ?? [];
  for (const url of urls) {
    const allowedFiles = BUNDLE_URL_ALLOWLIST.get(url);
    if (!allowedFiles || !allowedFiles.has(rel)) {
      throw new Error(`Unexpected URL ${url} in bundle: ${rel}`);
    }
  }
}

console.log('PASS source and bundle network audit');
