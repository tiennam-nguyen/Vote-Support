import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

function resolvePnpm() {
  const probe = spawnSync('pnpm', ['--version'], {
    stdio: 'ignore',
    shell: true,
  });
  if (probe.status === 0) {
    return { cmd: 'pnpm', prefix: [] };
  }
  return { cmd: 'npx', prefix: ['--yes', 'pnpm@11.25.0'] };
}

function runPnpm(runner, args) {
  const res = spawnSync(runner.cmd, [...runner.prefix, ...args], {
    stdio: 'inherit',
    shell: true,
  });
  if (res.status !== 0) {
    throw new Error(`Command failed: ${args.join(' ')}`);
  }
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const runner = resolvePnpm();
const skipCheck = process.argv.includes('--skip-check');

if (!skipCheck) {
  runPnpm(runner, ['release:check']);
}

runPnpm(runner, ['exec', 'wxt', 'zip', '-b', 'chrome', '--mv3']);

const expectedWxtZip = path.join(
  '.output',
  `${pkg.name}-${pkg.version}-chrome.zip`,
);
const sourceZip = existsSync(expectedWxtZip)
  ? expectedWxtZip
  : (() => {
      const candidate = readdirSync('.output').find((f) =>
        f.endsWith('-chrome.zip'),
      );
      if (!candidate) throw new Error('Built Chrome ZIP not found in .output');
      return path.join('.output', candidate);
    })();

mkdirSync('release', { recursive: true });
const artifactName = `vote-assist-${pkg.version}-chrome-mv3.zip`;
const artifactPath = path.join('release', artifactName);
copyFileSync(sourceZip, artifactPath);

const hash = createHash('sha256')
  .update(readFileSync(artifactPath))
  .digest('hex');
const checksumPath = artifactPath + '.sha256';
writeFileSync(checksumPath, `${hash}  ${artifactName}\n`, 'utf8');

console.log(`Version: ${pkg.version}`);
console.log(`Artifact: ${artifactPath}`);
console.log(`SHA-256: ${hash}`);
console.log(`Checksum file: ${checksumPath}`);
