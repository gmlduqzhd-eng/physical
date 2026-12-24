import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 메인 앱과 같은 가장 오래된 브라우저. 배포 폴더에는 메인 앱의 vite.config.ts가 없어서 여기에도 적는다.
const OLDEST_BROWSERS = ['safari15.4', 'ios15.4', 'chrome94', 'edge94', 'firefox100'];

/** 어느 커밋으로 만들었는지: 배포 폴더에 적어 둔 값 → Vercel이 알려 주는 값 → 이 저장소. 셋 다 없으면 null. */
function sourceCommit(): string | null {
  const valid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{7,40}$/.test(value) ? value.slice(0, 12) : null;
  try { const listed = valid(JSON.parse(readFileSync(new URL('../studio-source.json', import.meta.url), 'utf8')).commit); if (listed) return listed; } catch { /* 저장소에서 바로 만들 때는 이 파일이 없다. */ }
  const hosted = valid(process.env.VERCEL_GIT_COMMIT_SHA);
  if (hosted) return hosted;
  try { return valid(execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', cwd: fileURLToPath(new URL('.', import.meta.url)), stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch { return null; }
}
const builtAt = new Date();
const builtOn = new Date(builtAt.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** 언제 만든 화면인지 /version.json으로 알려 준다(scripts/healthcheck.mjs가 읽는다). 날짜와 공개 저장소의 커밋 번호뿐이다. */
const versionFile = (): Plugin => ({ name: 'studio-version', apply: 'build', generateBundle() {
  this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ builtAt: builtAt.toISOString(), commit: sourceCommit() }) + '\n' });
} });

export default defineConfig({
  cacheDir: fileURLToPath(new URL('../node_modules/.vite-studio', import.meta.url)),
  optimizeDeps: { include: ['qrcode'] },
  define: { __STUDIO_BUILT_ON__: JSON.stringify(builtOn) },
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), versionFile(), { name: 'deny-environment-files', configureServer(server) {
    server.middlewares.use((req, res, next) => {
      let path: string; try { path = decodeURIComponent((req.url ?? '').split('?')[0]); } catch { res.statusCode = 400; res.end(); return; }
      if (/(?:^|\/)\.env(?:\.|\/|$)/i.test(path)) { res.statusCode = 403; res.end('Forbidden'); return; }
      next();
    });
  } }], envDir: false,
  server: { host: '127.0.0.1', port: 5174, strictPort: true, proxy: { '/api/studio': 'http://127.0.0.1:8788' }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'] } },
  build: { outDir: '../dist-teacher', emptyOutDir: true, target: OLDEST_BROWSERS },
});
