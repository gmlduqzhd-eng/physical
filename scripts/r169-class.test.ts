import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React,{createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {anyoneScored,newLeader,podiumPlaces,rankGroups} from '../src/domain/ranking';
import type {GuidedEntry} from '../src/domain/guidedMission';
import type {ActivityRoomStatus} from '../src/application/useClassroomActivityStatus';

const read=(path:string)=>readFileSync(path,'utf8');
const store=new Map<string,string>();let blocked=false;
const localStorage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{if(blocked)throw Error('blocked');store.set(k,v);},removeItem:(k:string)=>{store.delete(k);},key:(i:number)=>[...store.keys()][i]??null,get length(){return store.size;}};
Object.assign(globalThis,{React,window:Object.assign(new EventTarget(),{localStorage,sessionStorage:localStorage})});
const {closeoutTime,finishedActivities,parseRoomMarks,readRoomMarks,recordCloseout,roomPlayId}=await import('../src/application/closeoutRecords');
const {CLASS_PROGRESS_KEY,clearProgress,readProgress,recordVote}=await import('../src/application/classProgressStore');
const {chooseClass,createClass,deleteClass,getRoster}=await import('../src/application/classRosterStore');
const {ActivityPauseBoundary,pauseNotice}=await import('../src/application/ActivityPauseContext');

const groups=(...scores:number[])=>scores.map((score,i)=>({id:`g${i+1}`,group_name:`${i+1}모둠`,score}));
test('같은 점수는 같은 등수이고 다음 등수는 건너뛴다',()=>{
 assert.deepEqual(rankGroups(groups(200,300,100,300,200,0)).map(r=>[r.group.id,r.rank,r.tied]),[['g2',1,true],['g4',1,true],['g1',3,true],['g5',3,true],['g3',5,false],['g6',6,false]]);
 assert.deepEqual(rankGroups(groups(...Array(10).fill(5))).map(r=>r.group.group_name),Array.from({length:10},(_,i)=>`${i+1}모둠`),'동점은 모둠 번호 순서');
 assert.deepEqual(rankGroups([{score:NaN},{score:3}]).map(r=>[r.score,r.rank]),[[3,1],[0,2]]);
});
test('시상대: 동점은 한 칸에, 모두 0점이면 비어 있다',()=>{
 const shape=(...s:number[])=>podiumPlaces(groups(...s)).map(p=>[p.rank,p.score,p.groups.length]);
 assert.deepEqual(shape(300,300,200,200,100,0),[[1,300,2],[3,200,2]]);assert.deepEqual(shape(5,4,4,4,1),[[1,5,1],[2,4,3]]);
 assert.deepEqual(shape(9,8,7,6),[[1,9,1],[2,8,1],[3,7,1]]);assert.deepEqual(shape(...Array(8).fill(100)),[[1,100,8]]);
 assert.deepEqual(shape(0,0,0),[]);assert.deepEqual(shape(),[]);assert.equal(anyoneScored(groups(0,0)),false);
});
test('1등 탈환 알림: 동점이 되거나 첫 점수를 얻은 때는 뜨지 않는다',()=>{
 assert.equal(newLeader(groups(0,0),groups(10,0)),null);assert.equal(newLeader(groups(10,0),groups(10,10)),null);
 assert.equal(newLeader(groups(10,10),groups(20,10)),null);assert.equal(newLeader(groups(10,0),groups(10,20))?.id,'g2');
});
test('TV와 학생 폰과 리모컨이 같은 순위 계산을 쓴다',()=>{
 for(const file of ['ScoreBoard','MobileMissionView','TeacherRemote'])assert.match(read(`src/presentation/${file}.tsx`),/from '\.\.\/domain\/ranking'/);
 assert.doesNotMatch(read('src/presentation/MobileMissionView.tsx'),/findIndex\(s => s\.id === groupId\) \+ 1/);assert.doesNotMatch(read('src/presentation/ScoreBoard.tsx'),/slice\(0, 3\)/);
});

const entry=(id:string,gameType:string,order=1)=>({mission:{id},gameType,order}) as unknown as GuidedEntry;
const plays=()=>readProgress().plays.map(p=>[p.id,p.play,p.at]);
test('수업 마무리: 한 모둠이라도 마친 활동만, 다시 열어도 한 번만 남긴다',()=>{
 const all=[entry('m-1','zigzag'),entry('m-2','low-animal-parade',2),entry('m-3','zigzag',3)];
 const done=finishedActivities(all,[{completed_missions:['m-1']},{completed_missions:['m-3','other']},{completed_missions:null}]);
 assert.deepEqual(done.map(e=>e.mission.id),['m-1','m-3']);
 recordCloseout(done,1000);recordCloseout(done,2000);
 assert.deepEqual(plays(),[['zigzag','room-m-1',1000],['zigzag','room-m-3',1000]]);
 // 늦게 도착한 완료는 그 활동만 더 남는다.
 recordCloseout(all,3000);assert.equal(plays().length,3);
 recordVote('zigzag','up',4000,roomPlayId('m-1'));assert.equal(readProgress().votes.length,1);
});
test('반을 바꾸거나 기록을 지운 뒤 마무리 화면을 다시 열어도 또 남기지 않는다',()=>{
 const one=[entry('m-9','zigzag')];
 createClass('3학년 2반');const cls=getRoster().current;assert.notEqual(cls,'default');
 recordCloseout(one,5000);assert.deepEqual(plays(),[['zigzag','room-m-9',5000]]);assert.equal(readRoomMarks().at(-1)?.cls,cls);
 assert(store.get(`${CLASS_PROGRESS_KEY}::${cls}`)?.includes('room-m-9'));
 chooseClass('default');recordCloseout(one,6000);assert(!plays().some(p=>p[1]==='room-m-9'));
 chooseClass(cls);clearProgress();recordCloseout(one,7000);assert.equal(plays().length,0);chooseClass('default');
});
test('저장이 막힌 브라우저에서도 이 탭에서는 한 번만 남기고, 깨진 표시는 버린다',()=>{
 const before=plays().length;blocked=true;recordCloseout([entry('m-b','zigzag')],8000);recordCloseout([entry('m-b','zigzag')],9000);blocked=false;
 assert.equal(plays().length,before+1);
 assert.deepEqual(parseRoomMarks([null,{play:'x',cls:'a'},{play:'room-1',cls:'A B'},{play:'room-1',cls:'c2',extra:1}]),[{play:'room-1',cls:'c2'}]);assert.deepEqual(parseRoomMarks({}),[]);
 assert.equal(closeoutTime('2026-12-01T00:00:00Z',Date.parse('2026-12-05')),Date.parse('2026-12-01'));assert.equal(closeoutTime('2027-01-01T00:00:00Z',5),5);assert.equal(closeoutTime(undefined,5),5);assert.equal(closeoutTime('?',5),5);
});

test('멈춘 학생 폰: 기다리는 동안에는 나가는 길이 없고, 끝나면 모둠 결과로, 나가게 되면 입장 화면으로 간다',()=>{
 const show=(status:ActivityRoomStatus,guided=true)=>renderToStaticMarkup(createElement(MemoryRouter,null,createElement(ActivityPauseBoundary,{paused:true,message:'안내',...pauseNotice(status,'/mobile/r/g',guided),children:null})));
 for(const status of ['paused','held','event','waiting','checking','unavailable','playing'] as const)assert.doesNotMatch(show(status),/<a /,status);
 assert.match(show('finished'),/<a href="\/mobile\/r\/g"[^>]*>우리 모둠 결과 보기<\/a>/);assert.doesNotMatch(show('finished'),/이어/);
 assert.match(show('gone'),/<a href="\/lobby"/);assert.match(show('event',false),/<a href="\/mobile\/r\/g"/);
 assert.match(read('src/application/useClassroomActivityStatus.ts'),/finished:'오늘 수업이 끝났어요\.'/);
});
test('점수판: 시작 전·멈춤·시간 끝을 말하고, 진행 중일 때만 작전 중이며, 시작 전에는 입장 QR이 켜져 있다',()=>{
 const board=read('src/presentation/ScoreBoard.tsx');
 for(const text of ['곧 시작해요','잠시 멈춤','시간이 끝났어요'])assert(board.includes(text),text);
 assert.match(board,/isRunning \? \(\s*<span[^>]*>작전 중<\/span>/);assert.match(board,/qrChoice \?\? gameRoom\?\.status === 'waiting'/);
});
test('학생 화면의 점수 안내는 방의 점수 확인 설정을 따르고, 리모컨 상태는 우리말이다',()=>{
 const mobile=read('src/presentation/MobileMissionView.tsx'),remote=read('src/presentation/TeacherRemote.tsx');
 assert.match(mobile,/score_review_enabled===true\?'게임을 끝내면 선생님이 보고 점수를 줘요\.'/);assert.doesNotMatch(mobile,/guidedMission\.requires_approval/);
 assert.doesNotMatch(remote,/\[\{r\.status\}\]|UNKNOWN/);assert.match(remote,/playing: '진행 중', paused: '잠시 멈춤'/);
 assert.doesNotMatch(read('src/presentation/GamePlayPage.tsx'),/(?<![\w-])text-stone-100/,'결과 카드의 옅은 바탕에서 안 보이는 글자색');
});
test('수업 보고서도 같은 등수를 쓴다: 동점은 같은 등수, 모두 0점이면 등수를 매기지 않는다',async()=>{
 const {buildComprehensiveReportText}=await import('../src/application/classReport');
 const make=(scores:number[])=>buildComprehensiveReportText({name:'방',pin_code:'1'} as never,scores.map((score,i)=>({id:String(i),group_name:`${i+1}모둠`,score,completed_missions:[]})) as never);
 const tie=make([10,30,30]);assert.match(tie,/🥇 2모둠[^\n]*\n🥇 3모둠[^\n]*\n🥉 1모둠/);
 const zero=make([0,0]).split('[2]')[0];assert.doesNotMatch(zero,/🥇|위 /);assert.match(zero,/👏 1모둠/);
 for(const text of [tie,make([0,0])]){const drafts=text.split('[3]')[1];assert.match(drafts,/▶ 1모둠\n/);assert.doesNotMatch(drafts,/\d위|함께했어요|🥇|👏/,'생활기록부 문장 초안에는 등수를 적지 않는다');}
});
test('반이 여럿이면 먼저 묻고, 이미 다른 반에 있는 판은 찾아 표시하며, 지운 반의 활동만 다시 남길 수 있다',()=>{
 chooseClass('default');createClass('옆 반');const next=getRoster().current,one=[entry('m-ask','zigzag')];
 assert.equal(recordCloseout(one,1000,false).some(m=>m.play==='room-m-ask'),false);assert.equal(plays().length,0,'묻기 전에는 남기지 않는다');
 recordCloseout(one,1000,true,true);assert.equal(plays().length,1);
 // 다른 컴퓨터에서 기록만 가져온 상황: 표시가 없어도 이미 있는 반을 찾는다.
 store.delete('physical_room_records_v1');chooseClass('default');const before=plays().length;
 assert.equal(recordCloseout(one,2000).find(m=>m.play==='room-m-ask')?.cls,next);assert.equal(plays().length,before);
 deleteClass(next);recordCloseout(one,3000);assert.equal(plays().length,before,'지운 반의 활동을 저절로 옮기지 않는다');
 recordCloseout(one,3000,true,true);assert.equal(plays().length,before+1);
 const control=read('src/presentation/GuidedClassroomControl.tsx');assert.match(control,/getRoster\(\)\.classes\.length < 2/);assert.match(control,/어느 반 수업이었나요\?/);assert.match(control,/다시 남기기/);
});
test('학생 화면: 서버 기본 설명과 점수 안내가 어긋나지 않고, 못 보낸 점수가 있으면 끝난 뒤에도 말해 준다',()=>{
 const mobile=read('src/presentation/MobileMissionView.tsx'),stock=/STOCK_GUIDED_DESC='([^']+)'/.exec(mobile)?.[1];
 assert.ok(stock&&read('supabase/migrations/20261020120828_atomic_guided_classroom_creation.sql').includes(stock),'서버가 적는 문장과 똑같아야 가려진다');
 assert.match(mobile,/data-unsent-score/);assert.match(read('src/presentation/GamePlayPage.tsx'),/status==='finished'&&hasUnsentScore\(queueLength,syncWarning\)\?\{detail:SYNC_WARNING\.unsent/);
});
