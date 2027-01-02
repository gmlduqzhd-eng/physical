import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Decimal MB, measured before HTTP compression. Keep headroom above the ~31 MB main app plus the ~5 MB intro video (round 189: 35 → 38 MB).
export const MAX_BUILD_BYTES = 38_000_000;
// The full-size master stays in Git only; the app serves media/intro-720.mp4.
export const retired = ['media/intro.mp4'];

export function auditBuild(dir) {
  const files = new Map();
  function visit(folder = '') {
    for (const entry of readdirSync(join(dir, folder), { withFileTypes: true })) {
      const name = folder ? folder + '/' + entry.name : entry.name;
      if (entry.isDirectory()) visit(name);
      else if (entry.isFile()) files.set(name, statSync(join(dir, name)).size);
      else throw Error('Unexpected build entry: ' + name);
    }
  }
  visit();
  const bytes = [...files.values()].reduce((a, b) => a + b, 0);
  const issues = [];
  if (bytes > MAX_BUILD_BYTES) issues.push('38 MB 초과');
  for (const path of retired) if (files.has(path)) issues.push('배포에서 빼 둔 원본 영상이 포함됨: ' + path);
  for (const path of ['index.html', 'sw.js', 'vision/pose_landmarker_lite.task',
    'vision/vision_wasm_internal.wasm', 'vision/vision_wasm_internal.js']) {
    if (!files.get(path)) issues.push('필수 파일 누락: ' + path);
  }
  for (const manifest of ['sw-precache.json', 'sw-plays.json', 'sw-all.json']) {
    const urls = JSON.parse(readFileSync(join(dir, manifest), 'utf8'));
    if (!Array.isArray(urls) || !urls.length) throw Error('비어 있는 목록: ' + manifest);
    for (const url of urls) if (!files.get(url.slice(1))) issues.push(manifest + ' 파일 누락: ' + url);
  }
  const largest = [...files].sort((a,b) => b[1] - a[1]).slice(0, 6);
  return { bytes, count: files.size, largest, issues };
}

if (import.meta.main) {
  const report = auditBuild('dist');
  console.log('physical 배포 용량: ' + report.bytes + ' / ' + MAX_BUILD_BYTES + ' bytes (' + report.count + '개)');
  for (const [name, bytes] of report.largest) console.log(bytes, name);
  for (const issue of report.issues) console.error(issue);
  if (report.issues.length) process.exitCode = 1;
}
