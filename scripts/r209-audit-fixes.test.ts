import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {cleanRoomGroup,cleanRoomGroups} from '../src/domain/roomGroups';
import {parseMatchClock,resumeClock,parseLessonProgress,SPORT_EVENTS} from '../src/domain/sportsClassroom';
import {COURSES} from '../src/domain/courses/index';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {SOLO_PLAYS} from '../src/domain/solo/index';
import type {RoomGroup} from '../src/domain/types';

const read=(p:string)=>readFileSync(p,'utf8');
const store=new Map<string,string>(),listeners=new Map<string,Set<(e:unknown)=>void>>();
let full=false;
(globalThis as {window?:unknown}).window={
 localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{if(full)throw new Error('QuotaExceededError');store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}},
 addEventListener:(type:string,fn:(e:unknown)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn);},
 removeEventListener:(type:string,fn:(e:unknown)=>void)=>{listeners.get(type)?.delete(fn);},
 dispatchEvent:(e:Event)=>{listeners.get(e.type)?.forEach(fn=>fn(e));return true;},
};
const backup=await import('../src/application/classBackupStore');
const roster=await import('../src/application/classRosterStore');
const progress=await import('../src/application/classProgressStore');
const medals=await import('../src/application/medalStore');
const league=await import('../src/application/leagueStore');
const {writeStorage}=await import('../src/application/browserStorage');
const {accountCopy,hasNotes}=await import('../src/domain/classBackup');
const cloudSyncDomain=await import('../src/domain/cloudSync');
const {contentKey}=cloudSyncDomain;
/** 가짜 계정을 붙인 자동 보관. 저장소와 기록은 진짜 코드를 쓴다. */
const server={payload:null as unknown,updatedAt:null as string|null,at:0};
const sync=(()=>{
 const code=ts.transpileModule(read('src/application/cloudAutoSync.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,out={} as Record<string,unknown>;
 const cloud={readAccount:async()=>({payload:server.payload,updatedAt:server.updatedAt}),saveToAccount:async(more:object)=>{server.payload={...JSON.parse(backup.exportBackupText()),...more};server.updatedAt=`T${++server.at}`;return {status:'ready',savedAt:server.updatedAt};}};
 const parts:Record<string,unknown>={react:{useSyncExternalStore:()=>null},browserStorage:{readStorage:()=>'가상 로그인'},classCloudStore:cloud,classBackupStore:backup,cloudSync:cloudSyncDomain,classBackup:{accountCopy,hasNotes}};
 vm.runInNewContext(code,{exports:out,require:(id:string)=>parts[id.split('/').at(-1)!],window,JSON,Date});
 return out as unknown as typeof import('../src/application/cloudAutoSync');
})();
const fresh=()=>{full=false;store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));};

test('한 줄 메모는 계정에 올리지 않고 파일에만 담는다',()=>{
 fresh();progress.recordPlay('sig-boss-raid',10,'p1');progress.recordPlay('sig-boss-raid',20,'p2');
 progress.recordReasons('sig-boss-raid','p1',['loved'],'공을 더 챙기기',11);progress.recordReasons('sig-boss-raid','p2',[],'메모만 적은 판',21);
 const account=JSON.parse(backup.exportBackupText()),file=JSON.parse(backup.exportFileText());
 assert.doesNotMatch(JSON.stringify(account),/공을 더|메모만|"note"/);assert.deepEqual(account.classes[0].progress.reasons,[{id:'sig-boss-raid',at:11,play:'p1',reasons:['loved']}]);
 assert.match(JSON.stringify(file),/공을 더 챙기기/);assert.match(JSON.stringify(file),/메모만 적은 판/);
 // 예전에 메모까지 올라간 계정 기록: 같은 내용으로 보되(묻지 않는다), 메모가 남아 있는 것을 알아본다.
 assert.equal(hasNotes(file),true);assert.equal(hasNotes(account),false);assert.equal(contentKey(accountCopy({classes:JSON.parse(JSON.stringify(file)).classes.map((c:{id:string;name:string;progress:object;journey:object})=>({id:c.id,name:c.name,progress:c.progress,journey:c.journey}))} as never)),contentKey(account));
 for(const odd of [{classes:[null]},{classes:[{progress:{reasons:'x'}}]},{classes:[{progress:{reasons:[{}]}}]}])assert.doesNotThrow(()=>{accountCopy(odd as never);hasNotes(odd as never);});
 const sync=read('src/application/cloudAutoSync.ts');assert.match(sync,/contentKey\(accountCopy\(serverBackup\)\)/);assert.match(sync,/decision==='same'&&!\(serverBackup&&hasNotes\(serverBackup\)&&!isEmptyBackup\(local\)\)/);
});

test('계정에서 가져와도 이 기기에 적어 둔 한 줄 메모는 남는다. 파일에서 가져오면 파일 그대로다',async()=>{
 fresh();progress.recordPlay('sig-boss-raid',10,'p1');progress.recordReasons('sig-boss-raid','p1',['loved'],'공을 더 챙기기',11);
 const account=backup.exportBackupText(),file=backup.exportFileText();
 progress.recordPlay('sig-move-bingo',30,'p3');progress.recordReasons('sig-move-bingo','p3',['hard'],'나중에 적은 메모',31);
 assert.equal(backup.applyBackup(backup.readBackupText(account)!),true);
 const now=JSON.parse(store.get(progress.CLASS_PROGRESS_KEY)!);assert.equal(now.plays.length,1);
 assert.deepEqual(now.reasons,[{id:'sig-move-bingo',at:31,play:'p3',reasons:[],note:'나중에 적은 메모'},{id:'sig-boss-raid',at:11,play:'p1',reasons:['loved'],note:'공을 더 챙기기'}]);
 assert.equal(contentKey(JSON.parse(backup.exportBackupText())),contentKey(JSON.parse(account)),'이어 둔 메모 때문에 계정과 다른 기록으로 보지 않는다');
 const parsed=await backup.readBackupFile(file);assert.ok(parsed&&parsed!=='offline');assert.equal(backup.applyBackup(parsed),true);
 assert.equal(JSON.parse(store.get(progress.CLASS_PROGRESS_KEY)!).reasons.length,1);
});

const entry=(play:string,note?:string)=>({id:'default',name:'우리 반',progress:{version:2,plays:[{id:'zigzag',at:5,play}],votes:[],reasons:[{id:'zigzag',at:6,play,reasons:['loved'],...(note?{note}:{})}]},journey:[]});
const onServer=(play:string,note?:string)=>{server.payload={kind:'physical-class-backup',version:1,savedAt:'x',current:'default',classes:[entry(play,note)]};server.updatedAt=`S${++server.at}`;};
test('자동 보관: 계정에 남은 예전 메모를 지우고, 그 때문에 다른 기기에 묻지 않는다',async()=>{
 fresh();onServer('p1','옛 메모');const before=server.updatedAt,rec=JSON.stringify({key:contentKey({classes:[entry('p1','옛 메모')]} as never),serverAt:before,own:true}),mine=JSON.stringify(entry('p1','옛 메모').progress);
 store.set(progress.CLASS_PROGRESS_KEY,mine);store.set(sync.SYNC_KEY,rec);
 assert.equal(await sync.syncOnce(true),'uploaded');assert.doesNotMatch(JSON.stringify(server.payload),/옛 메모/);assert.match(store.get(progress.CLASS_PROGRESS_KEY)!,/옛 메모/,'이 기기의 메모는 그대로');
 assert.equal(await sync.syncOnce(true),'same');
 // 메모를 지우기 전까지 맞춰 두었던 다른 기기에 새 판이 있어도, 아무도 고치지 않았으니 그대로 올린다.
 fresh();store.set(progress.CLASS_PROGRESS_KEY,mine);store.set(sync.SYNC_KEY,rec);progress.recordPlay('zigzag',50,'p2');
 assert.equal(await sync.syncOnce(true),'uploaded');assert.equal((server.payload as {classes:{progress:{plays:object[]}}[]}).classes[0].progress.plays.length,2);
});
test('자동 보관: 가져오기를 되돌리면, 메모를 지우러 올린 뒤라도 다른 기기의 기록을 말없이 덮어쓰지 않는다',async()=>{
 fresh();onServer('A-play','옛 메모');progress.recordPlay('zigzag',10,'B-play');
 assert.equal(await sync.syncOnce(true),'asked');
 const undo=backup.importBackup(backup.readBackupText(JSON.stringify(server.payload))!)!;
 assert.equal(await sync.syncOnce(),'uploaded');assert.equal(backup.undoImport(undo),'ok');
 assert.equal(await sync.syncOnce(),'asked');assert.match(JSON.stringify(server.payload),/A-play/);assert.doesNotMatch(JSON.stringify(server.payload),/B-play/);
 assert.match(read('src/application/classCloudStore.ts'),/next_payload:\{\.\.\.JSON\.parse\(text\) as ClassBackup,\.\.\.more\}/);
});

test('저장 공간이 꽉 차 이 탭에만 있는 기록도 파일에 모두 담긴다',()=>{
 fresh();progress.recordPlay('sig-boss-raid',10,'p1');full=true;
 progress.recordPlay('sig-move-bingo',20,'p2');writeStorage('physical_class_journey_v1',JSON.stringify([{kind:'play',date:'2027-01-02'}]));writeStorage('physical_done_activities_v1',JSON.stringify({'sig-boss-raid':true}));
 const file=JSON.parse(backup.exportFileText());full=false;
 assert.deepEqual(file.classes[0].progress.plays.map((p:{play:string})=>p.play),['p1','p2']);assert.equal(file.classes[0].journey.length,1);assert.deepEqual(file.classes[0].done,{'sig-boss-raid':true});
 assert.match(read('src/application/classBackupStore.ts'),/\$\{localDate\(now\)\}\.json/,'파일 이름의 날짜는 우리나라 날짜');
});

test('종목 메달과 리그전 점수는 반마다 따로 쌓이고, 반을 지우면 함께 지웠다가 되살린다',()=>{
 fresh();medals.awardMedals([{team:0,medal:'gold'}]);league.writeLeague({teams:4,scores:{'0-1':[2,1]}});
 assert.ok(store.has('physical_class_medals_v1'),'처음 반은 예전 자리 그대로라 쌓아 둔 메달이 보인다');
 roster.createClass('가상 2반');const id=roster.currentClassId();
 assert.deepEqual(medals.readTally(),{});assert.deepEqual(league.readLeague(),{teams:4,scores:{}});
 medals.awardMedals([{team:1,medal:'gold'}]);league.writeLeague({teams:5,scores:{'1-2':[3,3]}});
 const token=roster.deleteClass(id)!;assert.ok([...store.keys()].every(k=>!k.endsWith(`::${id}`)));assert.equal(Object.values(medals.readTally()).reduce((a,m)=>a+m.gold,0),1);
 assert.equal(roster.restoreClass(token),'ok');roster.chooseClass(id);assert.equal(league.readLeague().teams,5);
});

test('경기 시계: 가던 시계는 떠나 있던 시간까지 이어 세고, 한 시간 넘게 떠나 있었으면 멈춰 둔다',()=>{
 const at=1_000_000,clock={ms:2500,running:true,savedAt:at};
 assert.deepEqual(resumeClock(clock,at+4000),{ms:6500,running:true,stale:false});
 assert.deepEqual(resumeClock({...clock,running:false},at+4000),{ms:2500,running:false,stale:false});
 assert.deepEqual(resumeClock(clock,at+3_600_001),{ms:2500,running:false,stale:true});assert.deepEqual(resumeClock(clock,at-5),{ms:2500,running:false,stale:true});
 assert.deepEqual(resumeClock(null,at),{ms:0,running:false,stale:false});
 for(const bad of [null,'x',{},{ms:-1,savedAt:1},{ms:Infinity,savedAt:1},{ms:1,savedAt:'a'}])assert.equal(parseMatchClock(bad),null);
 assert.deepEqual(parseMatchClock({ms:1,running:'yes',savedAt:2,penalties:['x'],seconds:-3}),{ms:1,running:false,savedAt:2});
 const lesson={sport:'relay',day:'2027-01-04',stage:3,teams:2,level:'basic',scores:[null,null,null,null],awarded:false,clock:{ms:10,running:true,savedAt:5,penalties:[0,3]}};
 assert.deepEqual(parseLessonProgress(lesson,'relay','2027-01-04'),lesson);
 assert.match(read('src/presentation/SportsClassroom.tsx'),/classStorageKey\(LESSON_KEY,currentClassId\(\)\)/,'하던 수업은 반마다 따로 적는다');
});

test('학생 기기가 엉뚱한 값을 보내도 모둠 줄은 화면이 쓸 수 있는 모양이다',()=>{
 const row=(more:object)=>({id:'g',room_id:'r',group_name:'1모둠',avatar:'🐯',score:3,is_defused:false,is_hacked:false,item_buff_until:null,spy_device_id:null,completed_missions:['a'],badges:['rich'],stats:{laps:2},updated_at:'t',...more}) as unknown as RoomGroup;
 const good=row({});assert.deepEqual(cleanRoomGroup(good),good);
 for(const junk of ['문자',7,true,null,{a:1},[1,null,{b:2}]]){
  const g=cleanRoomGroup(row({completed_missions:junk,badges:junk,pending_missions:junk,stats:junk,group_name:junk,score:junk}));
  assert.deepEqual(g.completed_missions,[]);assert.deepEqual(g.badges,[]);assert.deepEqual(g.pending_missions,[]);assert.equal(typeof g.stats,'object');assert.ok(g.stats&&!Array.isArray(g.stats));assert.equal(typeof g.group_name,'string');assert.ok(Number.isFinite(g.score));
 }
 assert.deepEqual(cleanRoomGroup(row({completed_missions:['a','a',3,'b']})).completed_missions,['a','b']);
 assert.deepEqual(cleanRoomGroup(row({stats:{guided_reflections:{m:'good',n:{x:1}},found_treasures:'x',laps:'9',items_bought:2,other:[1]}})).stats,{guided_reflections:{m:'good'},found_treasures:[],laps:0,items_bought:2,other:[1]});
 assert.deepEqual(cleanRoomGroups(null),[]);
 assert.match(read('src/application/useGameLogic.ts'),/setScores\(cleanRoomGroups\(groups\.data\)\)/);
 assert.match(read('src/App.tsx'),/path="\/teacher\/room\/:roomId" element=\{hasSupabase \? <ClassroomErrorBoundary/,'선생님 수업 화면도 오류가 나면 그 화면만 다시 그린다');
});

test('안전: 목에서 맥박을 재게 하거나 눈을 감고 한 발로 서게 하지 않는다',()=>{
 const texts=JSON.stringify([COURSES,LESSON_GAME_CATALOG,SPORT_EVENTS,SOLO_PLAYS]);
 assert.doesNotMatch(texts,/손목이나 목|목 옆에서|(^|[^손])목의 맥박|눈 감고 한 발|눈감기 도전|눈을 감고 서서/);
 for(const line of texts.match(/"[^"]*맥박[^"]*"/g)??[])assert.doesNotMatch(line,/맥박을 (\S+ )?세(요|고|어)|분당 맥박/,line);
 assert.match(read('src/presentation/Manual.tsx'),/맥박은 손목에서 가볍게 느끼고 목은 누르지 않아요/);
});
