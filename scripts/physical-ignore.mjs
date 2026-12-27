import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { DAILY_RELEASES, getRecords, summarize } from './physical-storage.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] }).trim();
const nonRuntime = /^(?:\.github\/|docs\/(?!licenses\/)|video\/|README\.md$|public\/media\/intro(?:\.mp4|-poster\.jpg)$|scripts\/.*\.test\.(?:ts|mjs)$)/;

export async function decision(env, read = git, history = getRecords, now = Date.now()) {
  if (env.VERCEL_ENV === 'preview' || (env.VERCEL_GIT_COMMIT_REF && env.VERCEL_GIT_COMMIT_REF !== 'main'))
    return '개발 브랜치';
  if (env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main') return null;
  const subject = read('log', '-1', '--format=%s');
  if (subject.startsWith('[release]')) return null;
  if (subject.startsWith('[batch]')) return '다음 운영 배포에 포함';
  const previous = env.VERCEL_GIT_PREVIOUS_SHA;
  if (/^[0-9a-f]{40}$/.test(previous ?? '')) {
    // Compare with the last successful build, not HEAD^, so held changes cannot be lost.
    const paths = read('diff', '--name-only', '--no-renames', '-z', previous, 'HEAD', '--').split('\0').filter(Boolean);
    if (paths.every(path => nonRuntime.test(path))) return '운영 파일 변경 없음';
  }
  const records = await history(now, { todayOnly: true });
  const prior = records.filter(d => d.sha !== env.VERCEL_GIT_COMMIT_SHA);
  if (summarize(prior, now).today >= DAILY_RELEASES) return '오늘 자동 배포 한도 도달. 다음 main 푸시 또는 [release]로 배포';
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Vercel Ignored Build Step: 0 skips, 1 builds. Do not suppress fixes on API/git errors.
  try {
    const reason = await decision(process.env);
    console.log(reason || '운영 빌드 진행');
    process.exitCode = reason ? 0 : 1;
  } catch {
    console.warn('변경 또는 배포 기록 확인 불가. 운영 빌드를 진행합니다.');
    process.exitCode = 1;
  }
}
