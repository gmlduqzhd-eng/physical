import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import {SCREEN} from '../src/domain/glossary';
import {ROOM_AUTO_CLOSE_APPLIED,autoClosedText,lessonTime,preparedRoomText,roomKeepText,roomRetentionNotice,type ManagedRoom} from '../src/domain/roomAutoClose';
import {SYNC_WARNING,WAIT_MS,finishedScoreNotice,hasUnsentScore,settleSyncAction,splitExpired,type ScoreSaveResult,type SyncAction} from '../src/application/syncQueueLogic';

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
test('열려 있는 방에는 지워지는 날을 말하지 않고, 저절로 종료되는 때를 가리지도 않는다',()=>{
 const now=Date.parse('2026-12-25T00:00:00Z'),reopened=room({status:'waiting',deleteAfter:'2026-12-30T00:00:00Z'});
 assert.match(roomKeepText({...reopened,autoCloseAt:'2027-01-05T03:00:00Z'},now),/^쓰지 않으면 1월 [56]일 .+쯤 저절로 종료돼요/);
 // 새 규칙이 없는 서버는 다시 종료해도 처음 종료한 때부터 센다. 7일을 새로 준다고 하지 않는다.
 assert.match(roomKeepText(reopened,now),/^다시 연 방 · 종료하면 .+부터 지워질 수 있어요$/);
});
const DAY=86400000,END=Date.parse('2026-12-25T00:17:00Z'),iso=(days:number)=>new Date(END-days*DAY).toISOString();
const lesson=(more:object={})=>({status:'finished' as const,created_at:iso(20),started_at:null,finished_at:iso(0),last_used_at:iso(0),setup_minutes:40,global_time_modifier:2100,...more});
const group=(days:number,score=100)=>({score,completed_missions:score?['m']:[],updated_at:iso(days)});
test('저절로 종료된 수업의 기록과 리포트에는 종료된 날이 아니라 수업한 날이 적힌다',async()=>{
 assert.equal(lessonTime(lesson({started_at:iso(9)}),[]),iso(9),'종료를 잊은 방');
 assert.equal(lessonTime(lesson({started_at:iso(9.02)}),[group(9),group(20,0)]),iso(9),'점수가 마지막으로 들어온 때');
 assert.equal(lessonTime(lesson(),[group(6),group(20,0)]),iso(6),'멈춘 채 둔 방은 시작한 때가 비어 있다');
 assert.equal(lessonTime(lesson({finished_at:'2026-12-10T02:40:00Z'}),[{...group(0),updated_at:'2026-12-10T02:30:00Z'}]),'2026-12-10T02:40:00Z','그날 바로 종료한 수업은 전과 같다');
 assert.equal(lessonTime(lesson({started_at:iso(9)}),[group(-1)]),iso(9),'종료한 뒤에 고친 모둠은 세지 않는다');
 assert.equal(lessonTime(lesson(),[group(20,0)]),iso(0),'한 것이 없으면 준비한 날을 수업한 날이라고 하지 않는다');
 assert.equal(lessonTime(lesson({status:'waiting',started_at:null}),[]),null,'다시 연 방에 남은 예전 종료 시각');
 // 활동 완료는 모둠의 updated_at을 바꾸지 않는다. 점수를 아직 확인하지 않은 수업이 방을 준비한 날로 적히지 않게 한다.
 const approvedNone={score:0,completed_missions:['m'],updated_at:iso(2)};
 assert.equal(lessonTime(lesson({created_at:iso(2)}),[approvedNone]),iso(0));assert.equal(autoClosedText(lesson({created_at:iso(2)}),[approvedNone]),null);
 const {buildComprehensiveReportText}=await import('../src/application/classReport'),day=new Date(iso(9)),text=`${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
 assert.ok(buildComprehensiveReportText({...lesson({started_at:iso(9)}),name:'방',pin_code:'1'} as never,[]).includes('수업 일시: '+text));
 assert.match(read('src/presentation/GuidedClassroomControl.tsx'),/<CloseoutRecords [^>]*finishedAt=\{lessonTime\(room, scores\)\}/);
});
test('준비만 해 둔 방에는 언제 종료되는지, 저절로 종료된 방에는 까닭과 할 일을 말한다(새 규칙이 있는 서버에서만)',()=>{
 const waiting=(days:number)=>lesson({status:'waiting',finished_at:null,last_used_at:iso(days)});
 assert.match(preparedRoomText(waiting(3),END)!,/^시작하지 않고 두면 1월 5일쯤 저절로 종료돼요\./);assert.match(preparedRoomText(waiting(15),END)!,/곧 저절로 종료돼요/);
 assert.equal(preparedRoomText({...waiting(3),last_used_at:null},END),null,'적용 전이거나 되돌린 서버');assert.equal(preparedRoomText(lesson(),END),null);
 const text=(more:object,groups:ReturnType<typeof group>[]=[])=>autoClosedText(lesson(more),groups);
 assert.match(text({})!.text,/14일 넘게 쓰지 않은 방은 저절로 종료돼요.*새 QR/);assert.equal(text({})!.renew,true);
 assert.match(text({started_at:iso(9)})!.text,/하루 넘게 쓰지 않으면 저절로 종료돼요.*7일/);assert.equal(text({started_at:iso(9)})!.renew,false);assert.ok(text({},[group(6)]),'멈춘 채 둔 방');
 assert.equal(text({created_at:iso(1)}),null,'시작하지 않고 직접 종료한 새 방');assert.equal(text({},[group(0.01)]),null,'방금 직접 종료한 수업');
 assert.equal(text({global_time_modifier:900}),null,'오래전에 준비한 방으로 오늘 수업하고 직접 종료했지만 점수가 없을 때');assert.equal(text({global_time_modifier:2160})!.renew,true,'시작하지 않고 시간만 늘려 둔 방');
 for(const more of [{},{started_at:iso(9)}])assert.equal(text({...more,last_used_at:null}),null,'적용 전이거나 되돌린 서버');
 // 이 칸은 새 규칙만 적고, 되돌리면 비운다. 14일·24시간은 서버와 같다.
 assert.match(bodies(migration).get('physical_internal.stamp_classroom_finished')!,/NEW\.last_used_at:=clock_timestamp\(\)/);assert.match(rollback,/SET last_used_at=NULL/);assert.doesNotMatch(bodies(rollback).get('physical_internal.stamp_classroom_finished')!,/last_used_at/);
 assert.match(bodies(migration).get('physical_internal.classroom_idle')!,/'waiting' THEN interval '14 days' ELSE interval '24 hours'/);
 const control=read('src/presentation/GuidedClassroomControl.tsx');assert.match(control,/\{closed\.text\}[\s\S]{0,60}closed\.renew && <Link [^>]*to="\/teacher\/setup"/);assert.match(control,/data-prepared-room>\{prepared\}/);
});
test('끝난 수업에서 이미 보낸 점수를 못 보냈다고 하지 않고, 남은 점수가 있으면 보냈다고 하지 않는다',()=>{
 for(const sent of [SYNC_WARNING.capped,SYNC_WARNING.pending]){assert.equal(hasUnsentScore(0,sent),false);assert.equal(hasUnsentScore(1,sent),true);assert.equal(finishedScoreNotice(0,sent),sent);}
 for(const lost of [SYNC_WARNING.obsolete,SYNC_WARNING.expired(2)]){assert.equal(hasUnsentScore(0,lost),true);assert.equal(finishedScoreNotice(0,lost),lost);}
 assert.equal(hasUnsentScore(0,null),false);assert.equal(finishedScoreNotice(0,null),null);
 for(const warning of [null,SYNC_WARNING.wait,SYNC_WARNING.capped])assert.equal(finishedScoreNotice(1,warning),SYNC_WARNING.unsent,'끝난 방에는 저절로 들어가지 않는다');
 assert.match(read('src/presentation/GamePlayPage.tsx'),/status==='finished'&&hasUnsentScore\(queueLength,syncWarning\)\?\{detail:SYNC_WARNING\.unsent\}/);
 assert.match(read('src/presentation/MobileMissionView.tsx'),/data-unsent-score>\{finishedScoreNotice\(queueLength,syncWarning\)\}/);
 assert.match(read('src/application/useSyncQueue.ts'),/if \(isSentNotice\(outcome\.warning\) && queueRef\.current\.some\(item => item\.id !== action\.id\)\) setSyncWarning\(shown => shown === SYNC_WARNING\.wait \? shown : null\);/);
});
test('점수 확인을 켠 방의 네 번째 점수는 버리지 않고 기다리며, 끝난 방·나간 학생·8시간이 지난 점수에서 멈춘다',async()=>{
 const refused=bodies(migration).get('physical_internal.submit_classroom_score')!;
 assert.match(refused,/>=3 THEN RAISE EXCEPTION 'Submission limit' USING ERRCODE='22023'/,'서버의 글과 같아야 알아듣는다');assert.match(before.get('physical_internal.submit_classroom_score')!,/RAISE EXCEPTION 'Submission limit' USING ERRCODE='22023'/,'적용하기 전의 서버도');
 assert.equal(await send({error:{code:'22023',message:'Submission limit'},status:400}),'wait');
 for(const message of ['Pending submissions full','Score outside teacher limit','Score action conflict','Invalid action'])assert.equal(await send({error:{code:'22023',message},status:400}),'obsolete',message);
 assert.match(refused,/NOT physical_internal\.can_write_group\(row_id\) OR room\.status IN \('finished'[^)]*\) THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'/);
 let action=item(),now=1000,tries=0;
 for(;;){const {fresh}=splitExpired([action],now);if(!fresh.length)break;const next=await settleSyncAction(action,async()=>{tries++;return send({error:{code:'22023',message:'Submission limit'},status:400});},()=>now);assert.equal(next.done,false);if(next.done)break;assert.equal(next.failed.nextRetryAt,now+WAIT_MS);action=next.failed;now=next.failed.nextRetryAt!;}
 assert.ok(tries>900&&tries<=960,'30초마다 8시간까지만: '+tries);
 assert.deepEqual(await settleSyncAction(action,()=>send({error:{code:'42501',message:'Classroom access denied'},status:403})),{done:true,warning:SYNC_WARNING.obsolete});
});
test('개인정보 안내는 서버에 적용하기 전에도 뒤에도 맞는 말만 한다',()=>{
 assert.equal(ROOM_AUTO_CLOSE_APPLIED,false,'서버 적용을 확인하면 true로 바꾸고 이 줄도 함께 바꾼다');
 assert.equal(roomRetentionNotice(),roomRetentionNotice(ROOM_AUTO_CLOSE_APPLIED));
 const either=roomRetentionNotice(false);
 assert.match(either,/꼭 ‘수업 종료’를 눌러 주세요/);assert.match(either,/더 오래 남아 있을 수 있어요/);assert.match(either,/저절로 종료되고, 그때부터 7일 뒤에 지워질 수도 있어요/);assert.match(either,/횟수와 점수 합계를 하루쯤 보관할 수도 있어요/);
 assert.doesNotMatch(either,/저절로 삭제되지 않|24시간|14일/,'서버마다 다른 것을 잘라 말하지 않는다');
 assert.match(roomRetentionNotice(true),/24시간\(준비만 하고 시작하지 않은 방은 14일\)이 지나면 저절로 종료되고, 그때부터 7일 뒤에 삭제됩니다/);
 for(const applied of [true,false])assert.match(roomRetentionNotice(applied),/^종료한 수업방과 모둠 결과는 7일 보관 후/);
 assert.match(read('src/presentation/PrivacyPage.tsx'),/\{roomRetentionNotice\(\)\}/);
});
const queries=[...guide.matchAll(/```sql\n([\s\S]*?)```/g)].map(m=>m[1]);
test('선생님용 적용 안내: 읽기만 하는 질의 두 개, 있는 파일, 비밀 없음',()=>{
 assert.equal(queries.length,2);
 for(const query of queries){assert.doesNotMatch(query,/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|GRANT|TRUNCATE)\b/i);assert.doesNotMatch(query,/\br\.name\b|nickname|student_number/,'이름을 보여 주지 않는다');}
 for(const path of guide.match(/supabase\/[\w./-]+\.sql/g)!)assert.ok(existsSync(path),path);
 // 미리 보기의 기준이 실제 규칙과 같다.
 for(const text of ["interval '14 days'","interval '24 hours'"]){assert.ok(queries[0].includes(text));assert.ok(migration.includes(text));}
 assert.match(guide,/7일 뒤에 점수와 결과가 모두 지워져요/);assert.doesNotMatch(guide+migration+rollback,/supabase\.co|https?:\/\/|eyJ|service_role|sb_(secret|publishable)/);
});
test('적용 안내는 모든 선생님의 결과가 지워진다는 말로 시작하고, 저장하는 길과 알리는 글을 붙여넣기보다 앞에 둔다',()=>{
 const top=guide.slice(0,guide.indexOf('\n## 1.')),at=(text:string)=>{const i=guide.indexOf(text);assert.ok(i>=0,text);return i;};
 for(const text of ['수업 결과가 지워지는 일이에요','한꺼번에 종료','이 앱을 쓰는 모든 선생님의 방','되살릴 수 없어요','며칠 전에 ‘3. 저장하고 알리기’를 먼저'])assert.ok(top.includes(text),text);
 assert.ok(at('## 2. 미리 보기')<at('다른 선생님의 방도 들어 있어요')&&at('다른 선생님의 방도 들어 있어요')<at('## 3. 저장하고 알리기')&&at('## 3. 저장하고 알리기')<at('## 4. 붙여넣기'));
 assert.match(queries[0],/count\(DISTINCT teacher_id\) AS "만든 계정 수"/);
 // 안내에 적은 단추·화면 이름이 앱에 그대로 있다.
 for(const [name,file] of [['선생님이에요','UnifiedHomePage'],['📱 모둠 폰으로 하기','TodayLesson'],['수업방 관리 · 다른 방법','GuidedClassroom'],['수업방 만들기','GuidedClassroom'],['결과 내려받기','ClassroomOperations'],['이 수업 즉시 삭제','ClassroomOperations'],['관리자 운영실','ClassroomOperations'],['내 수업 정리','ClassroomOperations'],['지난 설정으로','GuidedClassroom'],['게임 점수 확인','components/ClassroomScoreReview'],['수업 종료','GuidedClassroomControl']]){at(name);assert.ok(read(`src/presentation/${file}.tsx`).includes(name),name);}
 // 화면 이름은 용어 사전에서 가져다 쓰므로 그 이름으로 본다.
 for(const name of [SCREEN.teacher,`${SCREEN.admin}(예전 화면)`])at(name);assert.match(read('src/presentation/GuidedClassroom.tsx'),/<Link to="\/admin">\{SCREEN\.admin\}\(예전 화면\)<\/Link>/);
 assert.ok(read('src/App.tsx').includes('path="/teacher/manage"')&&guide.includes('`/teacher/manage`'));
 // round 176: 처음 화면 맨 아래의 '선생님 로그인 · 내 수업'이 없어졌다. 안내에 적은 대로 오늘 수업 → 모둠 폰으로 하기 → 수업방 관리 → 내 수업 정리를 누르면 그 주소에 닿는다.
 assert.doesNotMatch(guide,/선생님 로그인 · 내 수업/);assert.match(read('src/presentation/TodayLesson.tsx'),/<Link [^>]*to="\/teacher\/setup"[^>]*>📱 모둠 폰으로 하기<\/Link>/);assert.match(read('src/presentation/GuidedClassroom.tsx'),/<Link to="\/teacher\/manage">내 수업 정리<\/Link>/);
 for(const way of ['앱 첫 화면에서 학년(휴대폰은 **선생님이에요**)을 누르고','**📱 모둠 폰으로 하기** → 맨 아래 **수업방 관리 · 다른 방법** → **내 수업 정리**','‘모둠 폰으로 하기’ → 맨 아래 ‘수업방 관리 · 다른 방법’ → ‘내 수업 정리’'])at(way);
 // 결과 내려받기는 내가 만든 방에만 있고, 방을 바꾸지 않는다.
 const page=read('src/presentation/ClassroomOperations.tsx'),save=page.slice(page.indexOf('const saveReport'),page.indexOf('return <FlowShell'));
 assert.match(page,/\{room\.owned&&<><Link to=\{'\/teacher\/room\/'\+room\.id\}>수업 열기<\/Link><button [\s\S]{0,60}?saveReport\(room\.id\)\}>결과 내려받기/);assert.match(save,/buildComprehensiveReportText\(/);assert.doesNotMatch(save,/\.(update|delete|rpc|insert)\(/);
});
test('끝부분이 빠지거나 아직 적용하지 않은 서버에서도 안내가 맞다',()=>{
 assert.doesNotMatch(guide,/일부만 복사하면 스스로 멈춰요/);assert.match(guide,/끝부분이 빠지면 빨간 글 없이 일부만 들어갈 수 있어요/);assert.match(guide,/‘적용했어요’ 표가 안 보이면\*\* 끝부분이 빠진 거예요/);
 assert.ok(migration.trimEnd().endsWith('AS "매시간 정리 예약";')&&guide.includes('`AS "매시간 정리 예약";`'),'붙여넣은 글의 끝을 알아보는 줄');
 // 새로 생기는 칸을 바로 부르면 적용하지 않은 서버에서 우리말 답 대신 영어 오류가 난다.
 assert.doesNotMatch(queries[1],/m\.(closed_rooms|failed_rooms)/);assert.match(queries[1],/to_jsonb\(m\)->>'closed_rooms'/);assert.match(queries[1],/아니요\. ‘4\. 붙여넣기’를 다시 해 주세요\./);
 assert.match(guide,/되돌렸으면 개발 담당에게도 알려 주세요/);
});

test('수업 준비에서 고르는 모둠 수는 서버가 받는 수를 넘지 않는다',()=>{
 const sql=readFileSync('supabase/migrations/20261020120828_atomic_guided_classroom_creation.sql','utf8');
 const limit=Number(/group_count NOT BETWEEN 1 AND (\d+)/.exec(sql)?.[1]);
 const screen=readFileSync('src/presentation/GuidedClassroom.tsx','utf8');
 assert.equal(Number(/const MAX_LESSON_GROUPS = (\d+);/.exec(screen)?.[1]),limit);
 // 지난 수업·공유 수업에서 불러온 모둠 수도 같은 한도로 줄인다.
 for(const [,value] of screen.matchAll(/setGroups\(((?:[^()]|\([^()]*\))*)\)/g))assert.match(value,/MAX_LESSON_GROUPS|e\.target\.value/);
});
