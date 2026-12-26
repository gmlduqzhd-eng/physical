import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {routeTitle,playIdOf} from '../src/domain/routeTitles';
import {MORE_LINKS} from '../src/domain/moreLinks';
import {HOME_VARIANTS,homeNodes,linksOf,nameOf,shownIn} from './home-for-test';

const read=(p:string)=>readFileSync(p,'utf8');
const cssFiles=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?cssFiles(join(dir,e.name)):e.name.endsWith('.css')?[join(dir,e.name)]:[]);
type Face={family:string;file:string;ranges:[number,number][]};
const faces=():Face[]=>[...read('src/presentation/fontFaces.css').matchAll(/@font-face\{font-family:(\w+);src:url\('\/fonts\/([^']+)'\)[^}]*unicode-range:([^}]+)\}/g)]
 .map(m=>({family:m[1],file:m[2],ranges:m[3].split(',').map(r=>{const [a,b]=r.replace('U+','').split('-');return [parseInt(a,16),parseInt(b??a,16)] as [number,number];})}));
const covers=(face:Face,cp:number)=>face.ranges.some(([a,b])=>cp>=a&&cp<=b);

test('every font piece named in the CSS and in index.html is shipped, and no page asks for a removed font',()=>{
 const list=faces();assert.ok(list.length>=5);
 for(const f of list)assert.ok(existsSync(join('public/fonts',f.file)),f.file);
 for(const m of read('index.html').matchAll(/href="\/fonts\/([^"]+)"/g))assert.ok(existsSync(join('public/fonts',m[1])),m[1]);
 for(const file of cssFiles('src')){const css=read(file);
  for(const m of css.matchAll(/url\(\s*['"]?\/fonts\/([^'")]+)/g))assert.ok(existsSync(join('public/fonts',m[1])),`${file}: ${m[1]}`);
  assert.doesNotMatch(css,/\b(?:Lesson|Game|Role|Landing|Activity|Unified)Pretendard\b|AccessQrSans|Maplestory/,file);}
});

test('the first font piece is small, and any Hangul or Latin letter is still drawn in the app font',()=>{
 const list=faces();
 for(const family of ['ForestSans','ForestSerif']){
  const mine=list.filter(f=>f.family===family);const app=mine.find(f=>f.file.includes('-app.'));assert.ok(app,family);
  assert.ok(statSync(join('public/fonts',app.file)).size<400_000,`${family} first piece stays small`);
  // 흔한 글자는 첫 조각에, 드문 글자(이름에 쓰는 '뷁', '똠' 등)는 뒤 조각에 있어야 한다.
  for(const ch of '가나다체육수업시작해요')assert.ok(covers(app,ch.codePointAt(0)!),`${family} app piece has ${ch}`);
  for(let cp=0xAC00;cp<=0xD7A3;cp+=37)assert.ok(mine.some(f=>covers(f,cp)),`${family} draws U+${cp.toString(16)}`);
 }
 // 조각은 뒤에 선언된 것부터 쓰인다. 모든 한글을 받는 조각이 맨 앞(가장 나중 순서)이어야 흔한 글자에 큰 파일을 받지 않는다.
 const sans=list.filter(f=>f.family==='ForestSans');
 assert.ok(sans[0].file.includes('-rest.')&&sans.at(-1)!.file.includes('-app.'));
 assert.ok(!covers(sans[0],0x1F600),'an emoji must not pull the big catch-all piece');
});

test('home does not pull Supabase unless this tab is signed in',()=>{
 const src=read('src/presentation/components/HomeAccountTabs.tsx');
 assert.doesNotMatch(src,/^import[^\n]*data\/supabase/m);
 assert.match(src,/if\(!readStorage\('physical_supabase_auth','session'\)\)return;/);
});

test('page titles follow the route',()=>{
 // round 180: 처음 화면의 탭 제목에도 무슨 앱인지 드러낸다. 앱이 켜지기 전에 보이는 index.html의 제목과 같다. 모르는 주소는 앱 이름만.
 assert.equal(routeTitle('/'),'초등 체육 수업 · 땀방울 원정대');assert.match(read('index.html'),/<title>초등 체육 수업 · 땀방울 원정대<\/title>/);
 assert.equal(routeTitle('/no-such-page'),'땀방울 원정대');
 assert.equal(routeTitle('/hub'),'활동 찾기 · 땀방울 원정대');
 assert.equal(routeTitle('/today'),'오늘 수업 · 땀방울 원정대');
 assert.equal(routeTitle('/tools'),'수업 도구 · 땀방울 원정대');
 assert.equal(routeTitle('/sports/volleyball'),'종목 교실 · 땀방울 원정대');
 assert.equal(routeTitle('/class-progress'),'우리 반 기록 · 땀방울 원정대');
 assert.equal(routeTitle('/guide'),'1분 안내 · 땀방울 원정대');
 assert.equal(playIdOf('/solo/play/zigzag'),'zigzag');
 assert.equal(routeTitle('/play/sig-boss-raid','우리 반 보스전'),'우리 반 보스전 · 땀방울 원정대');
 assert.equal(routeTitle('/play/unknown'),'놀이 · 땀방울 원정대');
 assert.doesNotMatch(read('index.html'),/130개/);
});

test('installed app: any orientation, PNG icons, and the home picture is kept for offline',()=>{
 const manifest=JSON.parse(read('public/manifest.json'));
 assert.equal(manifest.orientation,'any');
 const icons=manifest.icons as {src:string;type:string;purpose:string;sizes:string}[];
 for(const size of ['192x192','512x512'])assert.ok(icons.some(i=>i.type==='image/png'&&i.sizes===size&&i.purpose==='any'));
 assert.ok(icons.some(i=>i.type==='image/png'&&i.purpose==='maskable'));
 for(const i of icons)assert.ok(existsSync(join('public',i.src)),i.src);
 const touch=read('index.html').match(/rel="apple-touch-icon" href="([^"]+)"/);assert.ok(touch&&existsSync(join('public',touch[1])));
 // The worker follows quoted /images/… names inside the scripts (the build may quote with backticks).
 const sw=read('public/sw.js');const pattern=sw.match(/source\.matchAll\((\/\["'`\]\(\(\?:.*?\/g)\)/);assert.ok(pattern);
 const re=new RegExp(pattern[1].slice(1,pattern[1].lastIndexOf('/')),'g');
 const found=[...'srcSet:`/images/home-hero-900.webp`,src:"/images/home-hero-1600.webp"'.matchAll(re)].map(m=>m[1]);
 assert.deepEqual(found,['/images/home-hero-900.webp','/images/home-hero-1600.webp']);
 for(const f of found)assert.ok(existsSync(join('public',f)));
 // 빌드는 여러 크기를 한 문자열에 적는다(srcSet). 그 안의 크기도 모두 받아 두어야 휴대폰에서 끊겼을 때 그림이 깨지지 않는다.
 const many=sw.match(/source\.matchAll\((\/\(\\\/images.*?\/g)\)/);assert.ok(many);
 const set=read('src/presentation/UnifiedHomePage.tsx').match(/srcSet=("[^"]+")/);assert.ok(set);
 assert.deepEqual([...set[1].matchAll(new RegExp(many[1].slice(1,many[1].lastIndexOf('/')),'g'))].map(m=>m[1]),['/images/home-hero-900.webp','/images/home-hero-1600.webp']);
});

test('music stays off until asked, and the chosen brightness is remembered (first visit follows the device)',()=>{
 const music=read('src/application/BackgroundMusicContext.tsx');
 assert.match(music,/readStorage\(preferenceKey\) === "on"/);assert.match(music,/preload="none"/);
 // 음악은 '화면·소리' 설정 안의 배경음악 스위치로만 켠다(머리말을 누르기만 해서 켜지지 않는다).
 const header=read('src/presentation/components/HeaderUtilities.tsx');
 assert.match(header,/<BackgroundMusicButton\/>/);assert.doesNotMatch(header,/music\.toggle\(\)/);
 const theme=read('src/application/ThemeContext.tsx');
 assert.match(theme,/prefers-color-scheme: dark/);assert.match(theme,/localStorage\.setItem\(themeKey, next\)/);
 assert.match(theme,/localStorage\.getItem\(themeKey\)\) \?\? \(window\.sessionStorage\.getItem\(legacyTabKey\) === 'dark' \? 'dark' : null\)/);
});

test('home keeps one clear start and does not repeat the same doors',async()=>{
 // round 179: 처음 화면은 입구 셋으로 시작한다. 넓은 화면은 수업 시작, 좁은 화면은 학생 들어가기가 맨 앞이다.
 const home=await homeNodes();
 for(const v of HOME_VARIANTS){
  const shown=shownIn(home,v),links=linksOf(shown);
  // 두 번 나와도 되는 곳은 둘뿐이다: 활동 찾기(입구와 그림 카드 위의 '모두 보기'), 신호 대장(그림 카드로 나오는 날의 도구 칸).
  const twice=[...new Set(links.filter((to,i)=>links.indexOf(to)!==i))].filter(to=>to!=='/hub'&&to!=='/play/sig-signal-captain');
  assert.deepEqual(twice,[],`${v}: 같은 곳으로 가는 단추가 두 개다`);assert.equal(links.filter(to=>to==='/hub').length,2,v);
  const doors=shown.filter(n=>'data-home-door' in n.attrs).map(n=>nameOf(n,home));
  assert.deepEqual(doors,v==='wide'?['수업 시작','학생 들어가기','활동 찾기']:['학생 들어가기','수업 시작','활동 찾기']);
 }
 // 추천 활동 개수는 활동 찾기의 목록 제목이 말한다.
 assert.match(read('src/presentation/ActivityLibrary.tsx'),/추천 활동 \$\{source\.length\}개/);
 // 줄였어도 닿는 곳은 그대로다: 나머지 입구는 머리글 '더보기'에 있다(하나하나는 r176-first-screen이 확인).
 for(const to of ['/hub/low','/sports','/safety','/expeditions','/together'])assert.ok(MORE_LINKS.some(l=>l.to===to),to);
});
