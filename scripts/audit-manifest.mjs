import { readFileSync } from 'node:fs';
const manifest = JSON.parse(
  readFileSync(process.argv[2] ?? '.output/chrome-mv3/manifest.json', 'utf8'),
);
const allowed = ['storage', 'alarms', 'tabs'];
const host = 'https://sinhvienthehemoi.com/*';
if (
  manifest.manifest_version !== 3 ||
  JSON.stringify([...(manifest.permissions ?? [])].sort()) !==
    JSON.stringify(allowed.sort()) ||
  JSON.stringify(manifest.host_permissions) !== JSON.stringify([host]) ||
  manifest.optional_permissions?.length ||
  manifest.optional_host_permissions?.length ||
  manifest.externally_connectable ||
  manifest.content_scripts?.some(
    (s) =>
      s.matches.some(
        (m) =>
          m !==
          'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
      ) || s.all_frames,
  )
) {
  throw new Error('Manifest outside reviewed allowlist');
}
console.log('PASS manifest: MV3, storage/alarms/tabs, exact target scope');
// Defense in depth: reject dangerous vote-flow primitives anywhere in production source.
const { readdirSync } = await import('node:fs');
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(dir + '/' + e.name) : [dir + '/' + e.name],
  );
}
for (const file of [
  ...sourceFiles('src'),
  ...sourceFiles('entrypoints'),
].filter((f) => /\.[jt]s$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  if (
    /\.contentDocument\b|\.contentWindow\b|cf-turnstile-response|\.click\s*\(|dispatchEvent\s*\(|requestSubmit\s*\(|\.submit\s*\(/.test(
      text,
    )
  )
    throw new Error('Unsafe interaction primitive in ' + file);
}
console.log('PASS source interaction boundary');
