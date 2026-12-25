import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import {ROOM_AUTO_CLOSE_APPLIED,roomKeepText,roomRetentionNotice,type ManagedRoom} from '../src/domain/roomAutoClose';
import {SYNC_WARNING,WAIT_MS,settleSyncAction,type ScoreSaveResult,type SyncAction} from '../src/application/syncQueueLogic';

const read=(path:string)=>readFileSync(path,'utf8');
const NAME='20261225090000_guided_room_guard_and_auto_close.sql',MIGRATION=`supabase/migrations/${NAME}`,ROLLBACK=`supabase/rollback/${NAME}`,GUIDE='docs/server-room-guard-20261225.md';
const migration=read(MIGRATION),rollback=read(ROLLBACK),guide=read(GUIDE);
/** SQL 파일에서 함수 이름마다 본문을 모은다(같은 이름이 또 나오면 뒤의 것이 남는다). */
const bodies=(sql:string)=>new Map([...sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION (physical_internal\.\w+)\([\s\S]*?\bAS (\$\w*\$)([\s\S]*?)\2/g)].map(m=>[m[1],m[3]]));
const hash=(body:string)=>createHash('md5').update(body.replace(/\s+/g,' ').trim()).digest('hex');
/** 시작 확인 칸에 적힌 [바꾸기 전, 바꾼 뒤] 번호. */
const known=new Map([...migration.matchAll(/\('(physical_internal\.\w+)\([^']*\)','[^']+',ARRAY\[([^\]]+)\]/g)].map(m=>[m[1],[...m[2].matchAll(/'([0-9a-f]{32})'/g)].map(x=>x[1])]));
const migrations=readdirSync('supabase/migrations').filter(n=>/^\d+_.+\.sql$/.test(n)).sort();
const before=new Map(migrations.filter(n=>n<NAME).flatMap(n=>[...bodies(read('supabase/migrations/'+n))]));
const REPLACED=['secure_create_guided_classroom','classroom_effect','secure_attack_group','secure_purchase_classroom_buff','secure_increment_classroom_score','submit_classroom_score','stamp_classroom_finished','cleanup_classrooms','classroom_maintenance_status','managed_classrooms'].map(n=>'physical_internal.'+n);

test('시작 확인의 번호가 저장소의 앞 SQL·새 SQL·되돌리기 본문과 모두 맞는다',()=>{
 const after=bodies(migration),back=bodies(rollback);
 for(const name of REPLACED){
  assert.equal(known.get(name)?.length,2,name+' 번호 두 개');
  assert.equal(hash(before.get(name)!),known.get(name)![0],name+' 바꾸기 전');
  assert.equal(hash(after.get(name)!),known.get(name)![1],name+' 바꾼 뒤');
  assert.equal(hash(back.get(name)!),known.get(name)![0],name+' 되돌린 뒤');
  assert.ok(rollback.includes(`'${known.get(name)![0]}','${known.get(name)![1]}'`),name+' 되돌리기 시작 확인');
 }
 // 점수 장부는 처음 만든 secure_increment_classroom_score의 이름만 바꾼 것이다.
 assert.equal(hash(bodies(read('supabase/migrations/20261020013733_classroom_scoped_access.sql')).get('physical_internal.secure_increment_classroom_score')!),known.get('physical_internal.trusted_increment_classroom_score')![0]);
 assert.equal(hash(before.get('physical_internal.clear_finished_classroom_roster')!),known.get('physical_internal.clear_finished_classroom_roster')![0]);
 assert.deepEqual([...after.keys()].filter(name=>!REPLACED.includes(name)),['physical_internal.classroom_idle'],'번호 없이 바꾸는 함수가 없다');
});
test('적용 파일은 SQL Editor에 그대로 붙여넣을 수 있고, 권한과 예약을 바꾸지 않는다',()=>{
 for(const [label,sql] of [['적용',migration],['되돌리기',rollback]] as const){
  assert.doesNotMatch(sql,/^\s*\\/m,label+': psql 명령 없음');assert.doesNotMatch(sql,/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/mi,label+': 트랜잭션을 나누지 않음');
  assert.match(sql,/NOTIFY pgrst, 'reload schema';/);assert.doesNotMatch(sql,/\bGRANT\b/,label+': 새 권한을 주지 않음');
 }
 for(const m of migration.matchAll(/CREATE OR REPLACE FUNCTION (physical_internal\.\w+)([\s\S]*?)\bAS \$/g))assert.match(m[2],m[1].endsWith('stamp_classroom_finished')?/SET search_path=''/:/SECURITY DEFINER SET search_path ?= ?''/,m[1]);
 const code=migration.replace(/--.*$/gm,'').replace(/AS (\$\w*\$)[\s\S]*?\1/g,'');
 assert.doesNotMatch(code,/\bDROP\b|\bDELETE FROM\b|TRUNCATE|cron\.(schedule|unschedule)/i,'함수 밖에서는 지우거나 예약을 바꾸지 않는다');
 for(const m of code.matchAll(/ADD COLUMN (?!IF NOT EXISTS)/g))assert.fail('다시 실행할 수 없는 칸 더하기 '+m.index);
 // 시작 확인이 빠진 채 일부만 실행하면 첫 변경 전에 멈춘다.
 assert.ok(migration.indexOf('$guard$')<migration.indexOf('DO $together$')&&migration.indexOf('DO $together$')<migration.indexOf('ALTER TABLE'));
});
test('빈 DB 설치 목록에 모든 SQL이 차례대로 들어 있다',()=>{
 assert.deepEqual([...read('supabase/install_empty.psql').matchAll(/^\\ir migrations\/(.+)$/gm)].map(m=>m[1]),migrations);
 const hardening=read('scripts/test-server-hardening.mjs');
 assert.match(hardening,new RegExp(`all ${migrations.length} ordered migrations`));assert.match(hardening,/'guided_room_guard\.sql'/);
});
test('안내형 방에서는 학생의 아이템과 바로 더하기를 막고, 켜진 놀이와 예전 방은 그대로 둔다',()=>{
 const after=bodies(migration),of=(name:string)=>after.get('physical_internal.'+name)!;
 assert.match(of('secure_create_guided_classroom'),/guided_lesson = true/);assert.match(migration,/SET guided_lesson=true WHERE setup_minutes IS NOT NULL/);
 assert.match(of('classroom_effect'),/room\.guided_lesson AND effect NOT IN \('bomb_pass','infect'\)/);
 for(const name of ['secure_attack_group','secure_purchase_classroom_buff'])assert.match(of(name),/r\.guided_lesson AND NOT physical_internal\.owns_classroom\(r\.id\)/,name);
 assert.match(of('secure_increment_classroom_score'),/\(score_review_enabled OR guided_lesson\)\) AND NOT physical_internal\.owns_classroom/);
 const submit=of('submit_classroom_score');
 assert.ok(submit.indexOf('INTO done FROM')<submit.indexOf('granted:='),'다시 보낸 제출은 한도·횟수보다 먼저 알아본다');
 assert.ok(submit.indexOf('NOT room.guided_lesson')<submit.indexOf('amount<0'),'예전 방의 아이템 값(빼는 점수)은 막지 않는다');
 assert.match(submit,/ERRCODE='PT429'/);
});

/** 점수 보내기를 가짜 서버로 돌린다. */
const send=async(answer:{data?:unknown;error?:unknown;status?:number})=>{
 const out:Record<string,unknown>={},file='src/data/scoreRepository.ts';
 const code=ts.transpileModule(read(file),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports:out,require:()=>({ensureClassroomUser:async()=>'u',supabase:{rpc:async()=>({data:null,error:null,status:200,...answer})}}),crypto:globalThis.crypto,console:{error(){}}});
 return (out.ScoreRepository as {saveScoreAction(id:string,amount:number,action:string):Promise<ScoreSaveResult>}).saveScoreAction('g1',100,'a1');
};
test('새 서버의 답과 예전 서버의 답을 모두 알아듣는다',async()=>{
 assert.equal(await send({data:{state:'saved'}}),'saved','예전 서버');
 assert.equal(await send({data:{state:'saved',points:100,capped:false}}),'saved');
 assert.equal(await send({data:{state:'saved',points:500,capped:true}}),'capped');
 assert.equal(await send({data:{state:'pending',id:'x'}}),'pending');
 assert.equal(await send({error:{code:'PT429'},status:429}),'wait');
 assert.equal(await send({error:{code:'42501'},status:403}),'obsolete');
 assert.equal(await send({error:{code:'22023'},status:400}),'obsolete');
 assert.equal(await send({error:{code:''},status:0}),'retry');
});
const item=(retryCount?:number):SyncAction=>({id:'a',type:'INCREMENT_SCORE',payload:{id:'g1',amount:100},timestamp:1000,...(retryCount===undefined?{}:{retryCount})});
test('너무 자주 보낸 점수는 버리지 않고 30초 뒤 같은 번호로 다시 보내며, 연결 문제라고 하지 않는다',async()=>{
 const first=await settleSyncAction(item(),async()=>'wait',()=>5000);
 assert.deepEqual(first,{done:false,failed:{...item(1),nextRetryAt:5000+WAIT_MS},warning:SYNC_WARNING.wait});assert.equal(WAIT_MS,30000);
 assert.deepEqual(await settleSyncAction((first as {failed:SyncAction}).failed,async action=>{assert.equal(action.id,'a');return 'saved';}),{done:true,warning:null});
 assert.deepEqual(await settleSyncAction(item(),async()=>'capped'),{done:true,warning:SYNC_WARNING.capped},'최대 점수까지만 들어간 점수는 다시 보내지 않는다');
 for(const text of [SYNC_WARNING.wait,SYNC_WARNING.capped]){assert.doesNotMatch(text,/연결|인터넷|오류|실패|습니다/);assert.ok(text.length<=50,text);}
 const hook=read('src/application/useSyncQueue.ts');
 assert.match(hook,/setSyncWarning\(shown => outcome\.warning \?\? \(shown === SYNC_WARNING\.wait \? null : shown\)\)/);assert.match(hook,/syncWarning !== SYNC_WARNING\.capped[\s\S]{0,120}20000/);
 assert.match(read('src/presentation/KioskRelayView.tsx'),/result === 'retry' \|\| result === 'wait'/);
});

const room=(more:Partial<ManagedRoom>={}):ManagedRoom=>({id:'r1',name:'합성 수업',status:'playing',deleteAfter:null,legacy:false,owned:true,...more});
test('저절로 종료된다는 말은 서버가 그때를 알려 줄 때만 한다',()=>{
 const now=Date.parse('2026-12-25T00:00:00Z');
 assert.equal(roomKeepText(room(),now),'수업 종료 후 7일 보관','예전 서버');assert.equal(roomKeepText(room({autoCloseAt:null}),now),'수업 종료 후 7일 보관');
 assert.match(roomKeepText(room({autoCloseAt:'2026-12-26T03:00:00Z'}),now),/^쓰지 않으면 12월 2[67]일 .+쯤 저절로 종료돼요 · 종료 후 7일 보관$/);
 assert.match(roomKeepText(room({autoCloseAt:'2026-12-24T03:00:00Z'}),now),/^오래 쓰지 않아 곧 저절로 종료돼요/,'선생님이 쓰는 중이라 미뤄진 방');
 assert.match(roomKeepText(room({status:'finished',deleteAfter:'2026-12-30T00:00:00Z',autoCloseAt:'2026-12-24T03:00:00Z'}),now),/^삭제 기준 /);
 assert.equal(roomKeepText(room({legacy:true}),now),'소유자 없는 이전 방 · 자동 삭제 제외');
 const page=read('src/presentation/ClassroomOperations.tsx');
 assert.match(page,/\{roomKeepText\(room\)\}/);assert.match(page,/rooms\.some\(room=>room\.autoCloseAt\)&&<p>‘수업 종료’를 잊어도/);
 assert.match(page,/preview\.closingRooms!==undefined&&/);assert.match(page,/item\.closed_rooms!==undefined&&/);
 const after=bodies(migration);
 assert.match(after.get('physical_internal.managed_classrooms')!,/'autoCloseAt'/);assert.match(after.get('physical_internal.cleanup_classrooms')!,/'closingRooms',closing/);assert.match(after.get('physical_internal.classroom_maintenance_status')!,/closed_rooms,failed_rooms/);
});
test('개인정보 안내는 서버에 적용하기 전에는 저절로 종료된다고 약속하지 않는다',()=>{
 assert.equal(ROOM_AUTO_CLOSE_APPLIED,false,'서버 적용을 확인하면 true로 바꾸고 이 줄도 함께 바꾼다');
 assert.equal(roomRetentionNotice(),roomRetentionNotice(ROOM_AUTO_CLOSE_APPLIED));
 assert.match(roomRetentionNotice(false),/저절로 삭제되지 않으므로 수업이 끝나면 꼭 종료해 주세요/);assert.doesNotMatch(roomRetentionNotice(false),/저절로 종료/);
 assert.match(roomRetentionNotice(true),/24시간\(준비만 하고 시작하지 않은 방은 14일\)이 지나면 저절로 종료되고, 그때부터 7일 뒤에 삭제됩니다/);
 for(const applied of [true,false])assert.match(roomRetentionNotice(applied),/^종료한 수업방과 모둠 결과는 7일 보관 후/);
 assert.match(read('src/presentation/PrivacyPage.tsx'),/\{roomRetentionNotice\(\)\}/);
});
test('선생님용 적용 안내: 읽기만 하는 질의 두 개, 있는 파일, 비밀 없음',()=>{
 const queries=[...guide.matchAll(/```sql\n([\s\S]*?)```/g)].map(m=>m[1]);assert.equal(queries.length,2);
 for(const query of queries){assert.doesNotMatch(query,/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|GRANT|TRUNCATE)\b/i);assert.doesNotMatch(query,/\br\.name\b|nickname|student_number/,'이름을 보여 주지 않는다');}
 for(const path of guide.match(/supabase\/[\w./-]+\.sql/g)!)assert.ok(existsSync(path),path);
 // 미리 보기의 기준이 실제 규칙과 같다.
 for(const text of ["interval '14 days'","interval '24 hours'"]){assert.ok(queries[0].includes(text));assert.ok(migration.includes(text));}
 assert.match(guide,/7일 뒤에 지워져요/);assert.doesNotMatch(guide+migration+rollback,/supabase\.co|https?:\/\/|eyJ|service_role|sb_(secret|publishable)/);
});

test('수업 준비에서 고르는 모둠 수는 서버가 받는 수를 넘지 않는다',()=>{
 const sql=readFileSync('supabase/migrations/20261020120828_atomic_guided_classroom_creation.sql','utf8');
 const limit=Number(/group_count NOT BETWEEN 1 AND (\d+)/.exec(sql)?.[1]);
 const screen=readFileSync('src/presentation/GuidedClassroom.tsx','utf8');
 assert.equal(Number(/const MAX_LESSON_GROUPS = (\d+);/.exec(screen)?.[1]),limit);
 // 지난 수업·공유 수업에서 불러온 모둠 수도 같은 한도로 줄인다.
 for(const [,value] of screen.matchAll(/setGroups\(((?:[^()]|\([^()]*\))*)\)/g))assert.match(value,/MAX_LESSON_GROUPS|e\.target\.value/);
});
