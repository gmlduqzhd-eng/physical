import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const DAILY_RELEASES = 3;
export const WARNING_BYTES = 7_000_000_000;
const day = 86400000;
const kst = 9 * 3600000;
export const startOfToday = now => Math.floor((now + kst) / day) * day - kst;

// GitHub only sees Git-linked deployments. Allow two extra days for Vercel's retention
// sweep and round up to the previous 45.71 MB build even after the 35 MB cap.
const windowDays = 7 + 2;
const bytesPerRecord = 46_000_000;
export function summarize(records, now) {
  const rows = [...new Map(records.map(row => [row.id, row])).values()]
    .filter(row => row.creator?.login === 'vercel[bot]' && Date.parse(row.created_at) >= now - windowDays * day);
  const today = rows.filter(row => row.environment === 'Production' && Date.parse(row.created_at) >= startOfToday(now)).length;
  const estimate = rows.length * bytesPerRecord;
  return { count: rows.length, today, estimate, review: estimate >= WARNING_BYTES };
}

export async function getRecords(now, { todayOnly = false, request = fetch, token } = {}) {
  const since = todayOnly ? startOfToday(now) : now - windowDays * day;
  const rows = [];
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  for (let page = 1; page <= 20; page++) {
    const url = new URL('https://api.github.com/repos/gmlduqzhd-eng/physical/deployments');
    url.search = new URLSearchParams({ per_page: '100', page: String(page) }).toString();
    if (todayOnly) url.searchParams.set('environment', 'Production');
    const res = await request(url, { redirect: 'error', headers, signal: AbortSignal.timeout(todayOnly ? 3500 : 15000) });
    if (!res.ok) throw Error('GitHub deployments HTTP ' + res.status);
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.some(d => !d.id || !Number.isFinite(Date.parse(d.created_at))))
      throw Error('잘못된 GitHub 배포 응답');
    rows.push(...batch);
    if (batch.length < 100 || Date.parse(batch.at(-1).created_at) < since ||
        (todayOnly && summarize(rows, now).today >= DAILY_RELEASES)) return rows;
  }
  throw Error('배포 기록 전체를 확인할 수 없습니다.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const now = Date.now();
  const report = summarize(await getRecords(now, { token: process.env.GITHUB_TOKEN }), now);
  const message = [
    '### physical 배포 저장 공간 점검',
    '오늘 운영 배포 기록 ' + report.today + '건 (한국 시간).',
    '최근 ' + windowDays + '일 Git 연동 배포 ' + report.count + '건 × 46 MB = **약 ' +
      (report.estimate / 1e9).toFixed(2) + ' GB / 10 GB**. 점검선은 7 GB입니다.',
    '실패·정리된 기록도 포함할 수 있고 CLI 배포·오래된 보호본·다른 프로젝트는 빠질 수 있습니다.',
    '[팀 실측값 확인](https://vercel.com/gmlduqzhd-engs-projects/~/usage/deployments-storage)',
  ].join('\n\n');
  console.log(message);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + '\n');
  if (report.review) {
    console.error('::error::배포 저장 공간 추정치가 70% 이상입니다. Vercel Usage에서 팀 사용량과 보관 예외를 확인하세요.');
    process.exitCode = 1;
  }
}
