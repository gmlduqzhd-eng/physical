import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {limitMessage,studioLimit} from '../server/studioRateLimit.js';

const read=(path:string)=>readFileSync(path,'utf8');
const NAME='20270102090000_join_guard_and_ai_share.sql',migration=read('supabase/migrations/'+NAME),rollback=read('supabase/rollback/'+NAME),guide=read('docs/server-join-guard-20270102.md');
const bodies=(sql:string)=>new Map([...sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION ((?:physical_internal|physical_studio_limits)\.\w+)\([\s\S]*?\bAS (\$\w*\$)([\s\S]*?)\2/g)].map(m=>[m[1],m[3]]));
const hash=(body:string)=>createHash('md5').update(body.replace(/\s+/g,' ').trim()).digest('hex');
const known=new Map([...migration.matchAll(/\('(physical_\w+\.\w+)\([^']*\)','[^']+',ARRAY\['([0-9a-f]{32})','([0-9a-f]{32})'\]\)/g)].map(m=>[m[1],[m[2],m[3]]]));
const migrations=readdirSync('supabase/migrations').filter(n=>/^\d+_.+\.sql$/.test(n)).sort();
const before=new Map(migrations.filter(n=>n<NAME).flatMap(n=>[...bodies(read('supabase/migrations/'+n))]));
const REPLACED=['physical_internal.join_classroom_short_pin_profile','physical_internal.assign_classroom_short_pin','physical_studio_limits.request'];

test('시작 확인의 번호가 앞 SQL·새 SQL·되돌리기 본문과 모두 맞는다',()=>{
 const after=bodies(migration),back=bodies(rollback);assert.deepEqual([...known.keys()],REPLACED);
 for(const name of REPLACED){const [old,next]=known.get(name)!;
  assert.equal(hash(before.get(name)!),old,name+' 바꾸기 전');assert.equal(hash(after.get(name)!),next,name+' 바꾼 뒤');assert.equal(hash(back.get(name)!),old,name+' 되돌린 뒤');
  assert.ok(rollback.includes(`'${old}','${next}'`),name+' 되돌리기 시작 확인');}
 assert.deepEqual([...after.keys()].filter(n=>!REPLACED.includes(n)),['physical_internal.request_network'],'번호 없이 바꾸는 함수가 없다');
});
test('적용 파일은 그대로 붙여넣을 수 있고, 수업방·점수를 지우거나 새 권한을 주지 않는다',()=>{
 for(const sql of [migration,rollback]){assert.doesNotMatch(sql,/^\s*\\/m);assert.doesNotMatch(sql,/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/mi);assert.match(sql,/NOTIFY pgrst, 'reload schema';/);
  const code=sql.replace(/--.*$/gm,'').replace(/AS (\$\w*\$)[\s\S]*?\1/g,'');
  for(const m of code.matchAll(/DELETE FROM ([\w.]+)|DROP TABLE (?:IF EXISTS )?([^;]+)|TRUNCATE/g))assert.match(m[1]??m[2]??'',/^physical_internal\.classroom_wrong_pins(,physical_internal\.join_guard_key)?$|^physical_studio_limits\.counters$/,m[0]);}
 assert.doesNotMatch(migration,/\bGRANT\b/);
 for(const m of migration.matchAll(/CREATE OR REPLACE FUNCTION (physical_\w+\.\w+)([\s\S]*?)\bAS \$/g))assert.match(m[2],/SECURITY DEFINER SET search_path ?= ?''/,m[1]);
 assert.ok(migration.indexOf('$guard$')<migration.indexOf('DO $together$')&&migration.indexOf('DO $together$')<migration.indexOf('CREATE TABLE'));
 // 20261225 파일과 같은 함수를 바꾸지 않아야 어느 것을 먼저 넣어도 된다.
 const other=bodies(read('supabase/migrations/20261225090000_guided_room_guard_and_auto_close.sql'));for(const name of bodies(migration).keys())assert.ok(!other.has(name),name);
 assert.match(read('scripts/test-server-hardening.mjs'),/'join_guard\.sql'/);
});
test('되돌리기는 일부만 붙여넣으면 멈추고, 함수가 돌아온 것을 확인하고 끝난다',()=>{
 assert.ok(rollback.indexOf('DO $together$')<rollback.indexOf('CREATE OR REPLACE'));assert.ok(rollback.indexOf('DROP TABLE')<rollback.indexOf('DO $finish$')&&rollback.indexOf('DO $finish$')<rollback.indexOf('예전으로 돌아왔어요'));
 assert.match(read('scripts/test-server-hardening.mjs'),/join guard rollback/);
});
test('네 자리 번호는 이미 들어온 학생을 먼저 보고, 인터넷 제한·기기 제한·번호 확인 차례로 본다',()=>{
 const body=bodies(migration).get(REPLACED[0])!,at=(text:string)=>{const i=body.indexOf(text);assert.ok(i>=0,text);return i;};
 assert.ok(at('m.user_id=auth.uid()')<at("'network_limited'")&&at("'network_limited'")<at("'rate_limited'")&&at("'rate_limited'")<at('INSERT INTO physical_internal.classroom_wrong_pins'));
 assert.doesNotMatch(read('supabase/migrations/'+NAME).replace(/--.*$/gm,''),/(?:INSERT|UPDATE)[^;]*\b(?:ip|address)\b/i,'인터넷 주소를 적는 칸이 없다');
});
test('앱은 명단에 적히는 두 길로만 들어오고, 새 까닭을 쉬운 말로 알려 준다',()=>{
 const repo=read('src/data/classroomRepository.ts');
 assert.doesNotMatch(repo,/join_classroom_with_short_pin|join_secure_classroom/);assert.match(repo,/join_classroom_short_pin_profile/);assert.match(repo,/join_classroom_invite_profile/);
 const text=/network_limited:'([^']+)'/.exec(repo)?.[1]??'';assert.match(text,/QR/);assert.match(text,/15분/);assert.doesNotMatch(text,/IP|네트워크|습니다/);
 const privacy=read('src/presentation/PrivacyPage.tsx');assert.match(privacy,/틀린 번호와, 그 번호가 들어온 인터넷 주소를 알아볼 수 없게 바꾼 값을 한두 시간 보관할 수도 있어요/);assert.match(privacy,/계정마다 그날 AI를 몇 번 썼는지를 알아볼 수 없는 값과 함께 하루쯤 보관할 수도 있어요/);
});
test('AI는 계정마다 세고, 다시 로그인해도 같은 몫이며, 계정 번호는 그대로 나가지 않는다',async()=>{
 const env={...process.env},original=globalThis.fetch,secret='synthetic-secret-for-test-only-12345678',sent:{actor_hash:string;request_kind:string}[]=[];
 Object.assign(process.env,{STUDIO_LIMIT_URL:'https://limiter.example',STUDIO_LIMIT_KEY:'synthetic',STUDIO_LIMIT_SECRET:secret});
 globalThis.fetch=async(_url,init)=>{sent.push(JSON.parse(String(init?.body)));return new Response(JSON.stringify({allowed:false,retrySeconds:60,reason:'personal'}));};
 const id=(n:number)=>`00000000-0000-4000-8000-00000000000${n}`,nonce=(n:number,version:number,mark:string)=>`acct:${id(n)}:${version}:${mark.repeat(36)}`;
 try{
  assert.equal((await studioLimit('generate',nonce(1,1,'a'))).reason,'personal');
  await studioLimit('generate',nonce(1,2,'b'));await studioLimit('generate',nonce(2,1,'a'));await studioLimit('release',nonce(1,1,'a'));await studioLimit('generate','local-session');
  const [first,again,other,release,local]=sent.map(v=>v.actor_hash);
  assert.equal(first,again);assert.equal(first,release);assert.notEqual(first,other);assert.ok(!JSON.stringify(sent).includes(id(1)));
  // 서버 SQL이 '몫을 나누지 않는 공통 값'으로 알아보는 값과 같다.
  assert.equal(local,createHmac('sha256',secret).update('generation').digest('hex'));assert.match(migration,/extensions\.hmac\('generation',server_secret,'sha256'\)/);
 }finally{globalThis.fetch=original;process.env=env;}
 assert.match(limitMessage('personal','x'),/한 사람 몫/);assert.match(limitMessage('daily','x'),/전체 AI 생성 한도/);assert.equal(limitMessage('busy','잠시 뒤'),'잠시 뒤');
 for(const file of ['server/studioHandler.ts','api/teacher.ts'])assert.match(read(file),/error: limitMessage\(admission\.reason, '/,file);
});
test('안내 글의 숫자·파일·SQL이 실제와 맞다',()=>{
 for(const path of [`supabase/migrations/${NAME}`,`supabase/rollback/${NAME}`])assert.ok(guide.includes('`'+path+'`'),path);
 assert.match(migration,/>=40 THEN/);assert.match(guide,/15분에 40개/);assert.match(migration,/person_daily_limit integer NOT NULL DEFAULT 30/);assert.match(guide,/하루 30번/);assert.match(migration,/OFFSET 599\)/);assert.match(guide,/600개를 넘게/);assert.match(migration,/'47 \* \* \* \*'/);assert.match(guide,/매시 47분/);
 assert.ok(migration.trimEnd().endsWith('AS "틀린 번호 정리 예약";'));assert.ok(guide.includes('`AS "틀린 번호 정리 예약";`'));
 const blocks=[...guide.matchAll(/<!-- ([^>]+) -->\n```sql\n([\s\S]*?)```/g)];assert.deepEqual(blocks.map(m=>m[1]),['미리 보기','확인','몫 바꾸기','바로 풀기']);
 for(const [,label,sql] of blocks.slice(0,2))assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|DROP|ALTER|GRANT|TRUNCATE|CREATE)\b/,label+': 읽기만 한다');
 assert.match(read('docs/server-room-guard-20261225.md'),/server-join-guard-20270102\.md/);
});
