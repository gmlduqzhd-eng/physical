import { defineConfig, type Plugin } from 'vite'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import react from '@vitejs/plugin-react'
import { screenChunks } from './vite.chunks'

/**
 * 서비스워커가 설치될 때 미리 받아 둘 파일 목록(/sw-precache.json)을 만든다.
 * 예전에는 서비스워커가 스크립트 안의 파일 이름을 끝까지 따라가 앱 전체(약 4MB)를 받았다.
 * 이제는 첫 화면 묶음과 학생 화면(입장·모둠 폰)만 미리 받고, 나머지는 쓸 때 받아 둔다.
 */
// 처음 화면(UnifiedHomePage)도 여기 둔다. 다른 화면으로 먼저 들어왔거나 새 배포를 받은 기기에서도, 인터넷이 끊겼을 때 '처음 화면으로'가 열려야 한다.
// 미리 받는 화면: 학생이 들어오는 곳과 선생님이 수업 중에 자주 여는 곳(오늘 수업·활동 찾기·수업 도구).
// 교실 와이파이가 끊겨도 처음 여는 이 화면들이 바로 떠야 한다. 기록 화면(주간 계획·원정 지도·우리 반 기록)과 놀이 화면도
// 기록이 모두 기기 안에 있으므로 함께 받아 둔다. 체육관에서 여는 종목 교실(연속 차시)과 안전 교실·수영장 가기 전도 받아 둔다.
export const PRECACHE_ROUTES = /\/src\/presentation\/(?:UnifiedHomePage|Lobby|QuickJoin|MobileMissionView|TodayLesson|ActivityLibrary|ClassTools|WeekPlanPage|ClassJourney|ClassProgressPage|GamePlayPage|SportsClassroom|SafetyClassroom|PoolPrepPage|SoloToday|SoloHome|LowPlayground|components\/(?:TodayLessonBar|HomeMine))\.tsx$/
/**
 * 활동을 시작하는 데 필요한 화면(놀이·활동·안전 교실·단계별 활동 목록). 선생님이 오늘 수업이나 활동 목록을 열면
 * 서비스워커가 뒤에서 받아 둔다(/sw-plays.json, 압축하면 약 300KB). 수업 중에 와이파이가 끊겨도 처음 여는 활동이 열린다.
 * 카메라로 몸을 비추거나 QR을 읽는 부품은 크고, 인터넷 없이는 쓸 일이 없어 넣지 않는다.
 */
export const PLAY_PARTS = /\/src\/presentation\/(?:CoursesPage|ClassScreenPage|LowHomeCards|flagship\/FlagshipActivity|components\/(?:minigames|low|course|think|solo|common)\/.+|components\/PlayResumeCard)\.tsx?$/
export const HEAVY_PARTS = /\/(?:PoseControls|CameraQrPanel|poseRuntime|StationScanner)\.tsx?$/
/** 수업방 점수를 보내는 부품. 활동 중에 와이파이가 끊겨도 다시 이어졌을 때 바로 보낼 수 있게 미리 받아 둔다. */
export const PRECACHE_DATA = /\/src\/data\/(?:scoreRepository|supabase)\.ts$/
/** 효과음 녹음(src/assets/sfx). 메뉴 음악은 크기가 커서 넣지 않는다. */
export const SOUND_ASSET = /^assets\/sfx-[^/]+\.mp3$/
/** public 폴더의 모든 파일(이름순). 글꼴·그림·안내 화면도 배포가 바뀐 것으로 친다. */
const publicFiles = (dir: string, at = ''): string[] => readdirSync(join(dir, at), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? publicFiles(dir, join(at, entry.name)) : [join(at, entry.name)]).sort()
/** 배포 파일(이름과 내용)이 하나라도 달라지면 바뀌는 표시를 서비스워커 끝에 붙인다. 같은 파일이면 늘 같은 글이 나온다. */
export function markServiceWorker(source: string, files: readonly (readonly [string, string | Uint8Array])[]): string {
  const hash = createHash('sha256')
  for (const [name, content] of [...files].sort((a, b) => a[0] < b[0] ? -1 : 1)) hash.update(name).update('\0').update(content).update('\0')
  return `${source.trimEnd()}\n// build ${hash.digest('hex').slice(0, 16)}\n`
}
/** 열려야 하는 가장 오래된 브라우저(아이폰·아이패드 15.4, 2023년형 TV의 크롬 94). 정규식 뒤보기는 이 설정이 바꿔 주지 못해 scripts/r173-compat.test.ts가 막는다. */
export const OLDEST_BROWSERS = ['safari15.4', 'ios15.4', 'chrome94', 'edge94', 'firefox100']
/** 나중에 받는 화면 파일의 주소를 './파일'에서 '/assets/파일'로 바꾼다. */
export const absoluteImports = (code: string, folder: string) => code.replace(/\bimport\((["'`])\.\//g, (_found, quote: string) => `import(${quote}${folder}`)
/**
 * 크롬 94는 저장해 둔 스크립트를 다시 쓸 때 './파일'을 스크립트가 아니라 페이지 주소에서 찾는다.
 * 그래서 두 번째로 열 때부터 모든 화면이 '화면을 열다가 멈췄어요'가 되었다. '/'로 시작하는 주소면 괜찮다.
 */
function absoluteDynamicImports(): Plugin {
  let base = '/'
  return {
    name: 'absolute-dynamic-imports',
    apply: 'build',
    configResolved(config) { base = config.base },
    // 내용이 달라지므로 파일 이름(해시)도 달라지게 한다. 이름이 같으면 이미 저장된 옛 파일을 계속 쓴다.
    augmentChunkHash: () => 'absolute-dynamic-imports',
    // 맨 나중에 바꾼다. Vite가 './파일'을 보고 함께 받을 CSS 목록을 만들기 때문에, 먼저 바꾸면 화면이 CSS 없이 열린다.
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        for (const item of Object.values(bundle)) if (item.type === 'chunk') item.code = absoluteImports(item.code, base + item.fileName.slice(0, item.fileName.lastIndexOf('/') + 1))
      },
    },
  }
}
/**
 * 바로 열리는 화면: 주소마다 쓰는 파일을 HTML 머리에 적어 둔다(vercel.json이 그 주소에 이 HTML을 준다).
 * 적어 두지 않으면 앱을 다 받아 켠 다음에야 화면 파일을 찾기 시작해서, 활동 찾기와 놀이가 4초쯤 걸렸다.
 * index.html에는 처음 화면 파일을 적는다. 내용은 모두 같고 미리 받을 목록만 다르다.
 */
export const OPEN_PAGES: readonly { file: string; screens: readonly string[] }[] = [
  { file: 'index.html', screens: ['UnifiedHomePage'] },
  { file: 'today.html', screens: ['TodayLesson'] },
  { file: 'hub.html', screens: ['ActivityLibrary'] },
  { file: 'low.html', screens: ['LowPlayground'] },
  { file: 'courses.html', screens: ['CoursesPage'] },
  { file: 'solo.html', screens: ['SoloHome'] },
  { file: 'play.html', screens: ['GamePlayPage'] },
  { file: 'play-low.html', screens: ['GamePlayPage', 'components/low/LowPlayAny'] },
  { file: 'play-course.html', screens: ['GamePlayPage', 'components/course/CoursePlay'] },
  { file: 'play-phone.html', screens: ['GamePlayPage', 'components/minigames/common/PhonePlay'] },
  { file: 'play-solo.html', screens: ['GamePlayPage', 'components/solo/SoloPlay'] },
  { file: 'play-sig.html', screens: ['GamePlayPage', 'components/minigames/signature/SignaturePlay'] },
  { file: 'lobby.html', screens: ['Lobby'] },
  { file: 'join.html', screens: ['QuickJoin'] },
]
/** 머리글에 미리 받을 파일을 적는다. 이미 적혀 있는 시작 파일은 다시 적지 않는다. */
export function withPreloads(html: string, files: readonly string[]): string {
  const links = files.filter(file => !html.includes(`"/${file}"`)).map(file => file.endsWith('.css')
    ? `    <link rel="preload" as="style" crossorigin href="/${file}">\n`
    : `    <link rel="modulepreload" crossorigin href="/${file}">\n`)
  return html.replace(/[ \t]*<\/head>/, `${links.join('')}  </head>`)
}
function openPages(): Plugin {
  return {
    name: 'open-pages',
    apply: 'build',
    writeBundle(options, bundle) {
      const chunks = Object.values(bundle).flatMap(item => item.type === 'chunk' ? [item] : [])
      const dir = options.dir ?? 'dist', html = readFileSync(join(dir, 'index.html'), 'utf8')
      const filesOf = (screen: string) => {
        const files = new Set<string>()
        const visit = (chunk?: (typeof chunks)[number]) => {
          if (!chunk || files.has(chunk.fileName)) return
          files.add(chunk.fileName)
          chunk.viteMetadata?.importedCss.forEach(css => files.add(css))
          chunk.imports.forEach(name => visit(chunks.find(item => item.fileName === name)))
        }
        const first = chunks.find(chunk => chunk.facadeModuleId?.endsWith(`/src/presentation/${screen}.tsx`))
        if (!first) throw new Error(`미리 받을 화면 파일이 없어요: ${screen}`)
        visit(first)
        return [...files]
      }
      for (const { file, screens } of OPEN_PAGES) writeFileSync(join(dir, file), withPreloads(html, [...new Set(screens.flatMap(filesOf))]))
    },
  }
}
function swPrecacheList(): Plugin {
  let publicDir = 'public'
  return {
    name: 'sw-precache-list',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir },
    // 파일 이름(해시)이 모두 정해진 뒤(writeBundle)에 목록을 쓴다. generateBundle 단계에서는 이름이 아직
    // 바뀔 수 있어, 목록에 없는 파일 이름이 들어가 화면이 실제로는 미리 받아지지 않았다.
    writeBundle(options, bundle) {
      const chunks = new Map(Object.values(bundle).flatMap(item => item.type === 'chunk' ? [[item.fileName, item] as const] : []))
      const files = new Set<string>()
      const visit = (fileName: string) => {
        if (files.has(fileName)) return
        const chunk = chunks.get(fileName)
        if (!chunk) return
        files.add(fileName)
        chunk.viteMetadata?.importedCss.forEach(css => { if (css in bundle) files.add(css) })
        chunk.imports.forEach(visit)
      }
      for (const chunk of chunks.values()) if (chunk.isEntry || (chunk.facadeModuleId && (PRECACHE_ROUTES.test(chunk.facadeModuleId) || PRECACHE_DATA.test(chunk.facadeModuleId)))) visit(chunk.fileName)
      // 효과음 녹음(모두 합쳐 약 200KB)도 미리 받아 둔다. 인터넷이 끊긴 체육관에서도 같은 소리가 나야 한다.
      const sounds = Object.keys(bundle).filter(name => SOUND_ASSET.test(name))
      sounds.forEach(name => files.add(name))
      writeFileSync(join(options.dir ?? 'dist', 'sw-precache.json'), JSON.stringify([...files].sort().map(file => `/${file}`)))
      // 활동 화면에서 나중에 받는 부품(그림·이어 하기 카드)까지 따라가며, 위 목록에 없는 것만 적는다.
      const first = new Set(files)
      const facade = (fileName: string) => chunks.get(fileName)?.facadeModuleId ?? ''
      for (const chunk of chunks.values()) if (PLAY_PARTS.test(facade(chunk.fileName)) && !HEAVY_PARTS.test(facade(chunk.fileName))) visit(chunk.fileName)
      writeFileSync(join(options.dir ?? 'dist', 'sw-plays.json'), JSON.stringify([...files].filter(file => !first.has(file)).sort().map(file => `/${file}`)))
      // "인터넷 없이 쓰기 준비"를 누르면 받는 목록: 이 배포의 모든 화면 묶음(스크립트·스타일)과 효과음.
      const all = Object.keys(bundle).filter(name => /^assets\/.+\.(?:js|css)$/.test(name) || SOUND_ASSET.test(name)).sort().map(file => `/${file}`)
      writeFileSync(join(options.dir ?? 'dist', 'sw-all.json'), JSON.stringify(all))
      // 브라우저는 sw.js의 내용이 달라질 때만 새 서비스워커를 설치한다. 내용이 그대로면 새 버전이 나와도 목록을 다시 받지 않아
      // 인터넷 없이 쓰기 준비가 풀린다.
      const built = Object.values(bundle).map(item => [item.fileName, item.type === 'chunk' ? item.code : item.source] as const)
      // 개발 서버와 원본은 유지하고 실제로 배포한 파일만 서비스워커 버전에 반영한다.
      const copied = publicFiles(publicDir)
        .filter(name => !['media/intro.mp4'].includes(name.replaceAll('\\', '/')))
        .map(name => [name, readFileSync(join(publicDir, name))] as const)
      for (const [name, bytes] of copied) {
        const output = join(options.dir ?? 'dist', name)
        mkdirSync(dirname(output), { recursive: true })
        writeFileSync(output, bytes)
      }
      writeFileSync(join(options.dir ?? 'dist', 'sw.js'), markServiceWorker(readFileSync(join(publicDir, 'sw.js'), 'utf8'), [...built, ...copied]))
    },
  }
}

const chunks = screenChunks()

// https://vite.dev/config/
export default defineConfig({
  // Main and teacher dev servers must never overwrite each other's dep cache.
  cacheDir: 'node_modules/.vite-main',
  optimizeDeps: { include: ['qrcode'] },
  plugins: [react(), chunks.plugin, absoluteDynamicImports(), swPrecacheList(), openPages()],
  build: {
    copyPublicDir: false, // swPrecacheList copies the same filtered list on local and Vercel builds.
    target: OLDEST_BROWSERS,
    // 작은 녹음도 글자(data:)로 스크립트에 넣지 않고 파일로 둔다: 스크립트가 커지지 않고, 미리 받기 목록에 들어간다.
    assetsInlineLimit: (file: string) => file.endsWith('.mp3') ? false : undefined,
    rolldownOptions: { output: { codeSplitting: chunks.codeSplitting, assetFileNames: (asset: { originalFileNames: string[] }) => asset.originalFileNames.some(name => name.includes('assets/sfx/')) ? 'assets/sfx-[name]-[hash][extname]' : 'assets/[name]-[hash][extname]' } },
  },
  server: { proxy: { '/api/teacher': 'http://127.0.0.1:8787', '/api/health': 'http://127.0.0.1:8787' } },
})
