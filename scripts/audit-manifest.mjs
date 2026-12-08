import { readFileSync } from 'node:fs';
const manifest = JSON.parse(readFileSync(process.argv[2] ?? '.output/chrome-mv3/manifest.json', 'utf8'));
const allowed = ['storage', 'alarms', 'tabs'];
const host = 'https://sinhvienthehemoi.com/*';
if (manifest.manifest_version !== 3 ||
    JSON.stringify([...(manifest.permissions ?? [])].sort()) !== JSON.stringify(allowed.sort()) ||
    JSON.stringify(manifest.host_permissions) !== JSON.stringify([host]) ||
    manifest.optional_permissions?.length || manifest.optional_host_permissions?.length ||
    manifest.externally_connectable ||
    manifest.content_scripts?.some(s => s.matches.some(m => m !== 'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html') || s.all_frames)) {
  throw new Error('Manifest outside reviewed allowlist');
}
console.log('PASS manifest: MV3, storage/alarms/tabs, exact target scope');