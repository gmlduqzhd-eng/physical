import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,globSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {GAMES} from '../src/domain/gamesData';

const ROOT=fileURLToPath(new URL('..',import.meta.url));
const read=(p:string)=>readFileSync(join(ROOT,p),'utf8');
const smoke=(...args:string[])=>spawnSync(process.execPath,[join(ROOT,'scripts/game-catalog-smoke.cjs'),...args],{encoding:'utf8',cwd:ROOT,timeout:60_000});
const listed=(...args:string[])=>{const r=smoke('http://127.0.0.1:9',...args,'--list');assert.equal(r.status,0,r.stderr);return r.stdout.trim().split('\n');};
const yml=read('.github/workflows/checks.yml');
const catalogJob=yml.slice(yml.indexOf('\n  catalog:'),yml.indexOf('\n  screens:'));
const shards=[...(catalogJob.match(/\n {4}strategy:\n {6}fail-fast: false\n {6}matrix:\n {8}shard: \[([^\]]+)\]/)?.[1]??'').matchAll(/'([^']+)'/g)].map(m=>m[1]);

test('검사 설정에 적힌 묶음을 모두 합치면 등록된 활동이 빠짐없이, 겹치지 않게 한 번씩 열린다',()=>{
 assert.ok(shards.length>=2,'checks.yml의 catalog 작업에 묶음 목록이 있어야 해요');
 assert.deepEqual(shards,shards.map((_,i)=>`${i+1}/${shards.length}`),'1/n부터 n/n까지 모두 있어야 해요');
 const all=GAMES.map(g=>g.type as string);assert.equal(new Set(all).size,all.length);
 assert.deepEqual(listed(),all,'묶음을 고르지 않으면 예전처럼 전체를 순서대로 연다');
 const parts=shards.map(s=>listed(`--shard=${s}`));
 assert.equal(new Set(parts.flat()).size,parts.flat().length,'두 묶음에 같은 활동이 있어요');
 assert.deepEqual(parts.flat().sort(),[...all].sort());
 const sizes=parts.map(p=>p.length);assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1,`묶음 크기가 고르지 않아요: ${sizes}`);
 assert.deepEqual(parts[0],listed('--shard=1/'+shards.length),'같은 묶음은 언제나 같은 활동이다');
});

test('검사 설정은 묶음 목록을 그대로 쓰고, 대표 게임 검사는 한 번만 돈다',()=>{
 assert.match(catalogJob,/timeout --foreground \d+m npm run test:catalog:ci -- --shard=\$\{\{ matrix\.shard \}\}\n/);
 assert.equal(yml.split('npm run test:catalog:ci').length-1,1);
 assert.equal(yml.split('npm run test:signature:e2e').length-1,1);
 assert.match(catalogJob,/if \[ "\$\{\{ strategy\.job-index \}\}" = "0" \]; then\n +timeout --foreground \d+m npm run test:signature:e2e\n +fi$/m);
});

test('묶음을 잘못 적으면 아무것도 열지 않은 채 통과하지 않고 바로 실패한다',()=>{
 for(const bad of [['--shard='],['--shard=0/2'],['--shard=3/2'],['--shard=1'],['--shard=1/0'],['--shard=a/b'],['--shard=1/2x'],['--shards=1/2'],['--shard=1/2','--shard=2/2']]){
  const r=smoke('http://127.0.0.1:9',...bad);assert.notEqual(r.status,0,bad.join(' '));assert.match(r.stderr,/Unknown option --shard/,bad.join(' '));assert.equal(r.stdout,'',bad.join(' '));
 }
 // 형식은 맞지만 그 묶음에 활동이 하나도 없는 때
 for(const empty of [['--shard=9999/9999'],[GAMES[0].type,'--shard=2/2']]){const r=smoke('http://127.0.0.1:9',...empty);assert.notEqual(r.status,0);assert.match(r.stderr,/No catalog games to check in shard/);}
});

type Range=[number,number];
const pieces=(css:string)=>[...css.matchAll(/@font-face\{font-family:(\w+);src:url\('([^']+)'\)[^}]*unicode-range:([^}]+)\}/g)]
 .map(m=>({family:m[1],file:m[2],ranges:m[3].split(',').map((r):Range=>{const [a,b]=r.replace('U+','').split('-');return [parseInt(a,16),parseInt(b??a,16)];})}));

test('앱 문구의 한글은 모두 첫 글꼴 조각에 들어 있다',()=>{
 const app=pieces(read('src/presentation/fontFaces.css')).find(f=>f.family==='ForestSans'&&f.file.includes('-app.'));assert.ok(app);
 // '가-힣'의 힣은 글자 범위를 적는 표시라서 화면에 나오지 않는다.
 const missing=(text:string)=>[...new Set(text.replace(/-힣/g,''))].filter(c=>c>='가'&&c<='힣'&&!app.ranges.some(([a,b])=>c.codePointAt(0)!>=a&&c.codePointAt(0)!<=b));
 // 주석에만 있는 글자는 화면에 나오지 않으므로 뺀다. 빠진 글자가 보인 파일만 주석을 걷어 내고 다시 본다.
 const shown=(file:string,text:string)=>/\.tsx?$/.test(file)?ts.transpileModule(text,{fileName:file,compilerOptions:{removeComments:true,jsx:ts.JsxEmit.Preserve,target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext}}).outputText
  :file.endsWith('.sql')?text.replace(/\/\*[^]*?\*\/|--.*$/gm,''):text.replace(/\/\*[^]*?\*\/|<!--[^]*?-->/g,'');
 // 글꼴 도구와 같은 파일을 읽는다.
 const globs=[...(read('scripts/subset-fonts.py').match(/TEXT_GLOBS = \[([^\]]+)\]/)?.[1]??'').matchAll(/'([^']+)'/g)].map(m=>m[1]);
 const files=globs.flatMap(g=>globSync(g,{cwd:ROOT}));assert.ok(globs.length>=7&&files.length>300,`${globs.length} / ${files.length}`);
 const found=new Map<string,string>();
 for(const file of files){const text=read(file);if(missing(text).length)for(const c of missing(shown(file,text)))if(!found.has(c))found.set(c,file);}
 assert.equal(found.size,0,`첫 글꼴 조각에 없는 글자가 ${found.size}개 있어요: ${[...found.keys()].sort().join('')}
${[...found].map(([c,file])=>`  ${c}  ${file}`).join('\n')}
이 글자가 나오는 화면은 글꼴 파일을 하나 더(약 250KB) 받아요. 글꼴 조각을 다시 만들고, 바뀐 파일을 모두 커밋해요(없어진 옛 파일도 함께):
  python3 -m venv .venv-fonts && .venv-fonts/bin/pip install fonttools brotli
  .venv-fonts/bin/python -B scripts/subset-fonts.py`);
});

test('소개 영상 장면도 지금 있는 글꼴 조각을 쓴다',()=>{
 const video=read('video/art/fonts.css');
 assert.equal(video.replaceAll("url('../../public/fonts/","url('/fonts/"),read('src/presentation/fontFaces.css'));
 for(const f of pieces(video))assert.ok(existsSync(join(ROOT,'video/art',f.file)),f.file);
});

test('운영 안내는 지금 방식을 말하고, 옛 제품 정의서는 옛 문서라고 알린다',()=>{
 const guide=read('docs/operations-guide.md');
 for(const name of ['verify','screens',...shards.map(s=>`catalog (${s})`)])assert.ok(guide.includes('`'+name+'`'),`합치기 전에 볼 검사 이름: ${name}`);
 // 메인 배포는 빌드만 한다. 이 설정이 바뀌면 운영 안내의 '배포' 설명도 고친다.
 assert.equal(JSON.parse(read('vercel.json')).buildCommand,'npm run build');
 assert.match(read('docs/PRD.md').slice(0,300),/옛 문서/);
});
