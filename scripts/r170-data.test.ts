import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(p:string)=>readFileSync(p,'utf8');
// 이 파일은 따로 도는 프로세스라 window를 가짜로 둔다(가상 데이터만 쓴다). quota: 저장할 수 있는 글자 수.
const store=new Map<string,string>(),session=new Map<string,string>();
const listeners=new Map<string,Set<(e:unknown)=>void>>();
// failOnce: 한 번 막힌 뒤에는 풀린다(가져오던 것을 거두면 원래 들어 있던 만큼 자리가 생기는 것처럼).
let failKey:RegExp|null=null,failOnce=false,quota=Infinity,denied=false;
const used=()=>[...store].reduce((a,[k,v])=>a+k.length+v.length,0);
const storage=(map:Map<string,string>,limited:boolean)=>({
 getItem:(k:string)=>{if(limited&&denied)throw new Error('SecurityError');return map.get(k)??null;},
 setItem:(k:string,v:string)=>{if(limited&&failOnce&&failKey?.test(k)){failKey=null;throw new Error('QuotaExceededError');}if(limited&&(denied||failKey?.test(k)||used()-(map.has(k)?k.length+map.get(k)!.length:0)+k.length+v.length>quota))throw new Error('QuotaExceededError');map.set(k,v);},
 removeItem:(k:string)=>{if(limited&&denied)throw new Error('SecurityError');map.delete(k);},
});
(globalThis as {window?:unknown}).window={
 localStorage:storage(store,true),sessionStorage:storage(session,false),
 addEventListener:(type:string,fn:(e:unknown)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn);},
 removeEventListener:(type:string,fn:(e:unknown)=>void)=>{listeners.get(type)?.delete(fn);},
 dispatchEvent:(e:Event)=>{listeners.get(e.type)?.forEach(fn=>fn(e));return true;},
};
const json=(key:string)=>JSON.parse(store.get(key)??'null') as unknown;
const all=()=>JSON.stringify([...store].sort());

const storageLib=await import('../src/application/browserStorage');
const backup=await import('../src/application/classBackupStore');
const roster=await import('../src/application/classRosterStore');
const progress=await import('../src/application/classProgressStore');
const {classStorageKey}=await import('../src/domain/classRoster');
const {compareBackups}=await import('../src/domain/classBackup');
const {contentKey,decideSync,syncAfterUndo}=await import('../src/domain/cloudSync');
const {NOTES_KEY,noteUnsaved,readNote,withNote,readNotes}=await import('../src/application/activityNotes');
const {DONE_KEY}=await import('../src/application/doneActivities');
const {FAVORITES_KEY}=await import('../src/application/useActivityFavorites');
const {GEAR_KEY}=await import('../src/domain/ownedGear');
const {MEDAL_KEY,awardMedals,readTally}=await import('../src/application/medalStore');
const {LEAGUE_KEY,readLeague,writeLeague}=await import('../src/application/leagueStore');
const {SERIES_BASE}=await import('../src/application/sportSeriesStore');
const {ROOM_RECORDS_KEY}=await import('../src/application/closeoutRecords');
const {BACKUP_MARK_KEY,getBackupMark}=await import('../src/application/backupMarkStore');
const {buildWeekPlan,pinWeek,weekKeyOf}=await import('../src/domain/weekPlan');
const {DEFAULT_TODAY}=await import('../src/domain/todayLesson');
const {EMPTY_PROGRESS}=await import('../src/domain/classProgress');

const PROGRESS='physical_class_progress_v1',JOURNEY='physical_class_journey_v1',WEEK='physical_week_plan_v1';
const plays=(n:number,tag='p')=>({version:2,plays:Array.from({length:n},(_,i)=>({id:'sig-boss-raid',at:1000+i,play:`${tag}${i}`})),votes:[],reasons:[]});
const stamps=(n:number)=>Array.from({length:n},(_,i)=>({kind:'play',date:`2026-11-0${i+1}`}));
const pin=()=>pinWeek(buildWeekPlan(DEFAULT_TODAY,3,EMPTY_PROGRESS,weekKeyOf(Date.now())),Date.now());
const reset=()=>{failKey=null;failOnce=false;quota=Infinity;denied=false;storageLib.clearDeviceInformation();store.clear();session.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));};
/** 반 두 개와 모든 기록이 든 기기. 둘째 반의 id를 돌려준다. */
function seed(name='5학년 2반'):string{
 reset();roster.createClass(name);const id=roster.currentClassId();
 for(const [base,cls,value] of [[PROGRESS,'default',plays(12)],[JOURNEY,'default',stamps(3)],[DONE_KEY,'default',{'sig-boss-raid':true}],[PROGRESS,id,plays(5,'q')],[JOURNEY,id,stamps(2)],[DONE_KEY,id,{'sig-move-bingo':true}],[WEEK,id,pin()],[SERIES_BASE,id,{'badminton-3':[1,2]}]] as const)store.set(classStorageKey(base,cls),JSON.stringify(value));
 for(const [key,value] of [[NOTES_KEY,{'sig-boss-raid':{caution:'지금 메모',tip:'',at:5}}],[FAVORITES_KEY,['sig-boss-raid']],[GEAR_KEY,['ball']],[MEDAL_KEY,{청팀:{gold:2,silver:0,bronze:0}}],[LEAGUE_KEY,{teams:4,scores:{'0-1':[2,1]}}],[ROOM_RECORDS_KEY,[{play:'room-1',cls:id}]],[BACKUP_MARK_KEY,{at:7,plays:3,cloudAt:0,snoozedPlays:0}]] as const)store.set(key,JSON.stringify(value));
 roster.reloadRoster();
 return id;
}
/** 다른 기기에서 받은 파일: 반 하나는 같고('우리 반'), 하나는 새 반이다. */
async function otherFile(extra=true){
 reset();roster.createClass('6학년 1반');const id=roster.currentClassId();
 store.set(PROGRESS,JSON.stringify(plays(8,'f')));store.set(JOURNEY,JSON.stringify(stamps(1)));store.set(classStorageKey(JOURNEY,id),JSON.stringify(stamps(4)));
 if(extra){store.set(classStorageKey(DONE_KEY,id),JSON.stringify({'sig-signal-captain':true}));store.set(NOTES_KEY,JSON.stringify({'tag-game':{caution:'파일 메모',tip:'',at:1},'sig-move-bingo':{caution:'또',tip:'',at:2}}));store.set(LEAGUE_KEY,JSON.stringify({teams:5,scores:{}}));store.set(FAVORITES_KEY,JSON.stringify(['sig-move-bingo']));}
 const text=backup.exportFileText();
 return {id,text};
}
const open=async(text:string)=>{const parsed=await backup.readBackupFile(text);assert.ok(parsed&&parsed!=='offline');return parsed;};

test('저장이 막히면 false를 돌려주고, 이 탭에만 있는 값으로 표시했다가 다시 저장되면 풀린다',()=>{
 reset();store.set(NOTES_KEY,'{}');failKey=/activity_notes/;
 assert.equal(storageLib.writeStorage(NOTES_KEY,JSON.stringify(withNote(readNotes(),'sig-boss-raid','콘 간격','',3))),false);
 assert.equal(storageLib.isUnsaved(NOTES_KEY),true);assert.equal(store.get(NOTES_KEY),'{}');
 assert.equal(readNote('sig-boss-raid')?.caution,'콘 간격','적은 글은 이 탭에 남는다');
 assert.equal(noteUnsaved('sig-boss-raid'),true);assert.equal(noteUnsaved('sig-move-bingo'),false,'다른 활동의 메모까지 저장 안 됨으로 보이지 않는다');
 assert.equal(storageLib.retryUnsaved(NOTES_KEY),false);failKey=null;assert.equal(storageLib.retryUnsaved(NOTES_KEY),true);
 assert.equal(storageLib.isUnsaved(NOTES_KEY),false);assert.equal(noteUnsaved('sig-boss-raid'),false);assert.equal((json(NOTES_KEY) as Record<string,{caution:string}>)['sig-boss-raid'].caution,'콘 간격');
});

test('저장소를 아예 못 쓰는 브라우저에서도 이 탭에서는 쓰고, 저장 안 됨으로 보인다',()=>{
 reset();denied=true;awardMedals([{team:0,medal:'gold'}]);awardMedals([{team:0,medal:'gold'}]);
 assert.equal(readTally()['청팀'].gold,2);assert.equal(storageLib.isUnsaved(MEDAL_KEY),true);
 assert.equal(writeLeague({teams:4,scores:{'0-1':[1,0]}}),false);assert.deepEqual(readLeague().scores,{'0-1':[1,0]});assert.equal(storageLib.isUnsaved(LEAGUE_KEY),true);
 denied=false;
});

test('저장이 막힌 사이 다른 탭이 저장했으면, 저장된 기록이 먼저다(옛 값으로 덮어쓰지 않는다)',()=>{
 reset();store.set(FAVORITES_KEY,'["sig-boss-raid"]');failKey=/favorites/;storageLib.writeStorage(FAVORITES_KEY,'["a"]');
 assert.equal(storageLib.readStorage(FAVORITES_KEY),'["a"]');failKey=null;
 store.set(FAVORITES_KEY,'["sig-boss-raid","sig-move-bingo"]');
 assert.equal(storageLib.isUnsaved(FAVORITES_KEY),false);assert.equal(storageLib.readStorage(FAVORITES_KEY),'["sig-boss-raid","sig-move-bingo"]');
});

test('판 기록: 막혔다가 다시 저장하면 그사이 다른 탭의 판과 함께 남는다',()=>{
 reset();progress.recordPlay('sig-boss-raid',1,'p1');failKey=/class_progress/;progress.recordPlay('sig-boss-raid',2,'p2');
 assert.equal(progress.progressSaveFailed(),true);assert.equal(progress.retryProgress(),false);failKey=null;
 const tab=json(PROGRESS) as {plays:object[]};tab.plays.push({id:'sig-boss-raid',at:3,play:'p3'});store.set(PROGRESS,JSON.stringify(tab));
 assert.equal(progress.retryProgress(),true);assert.equal(progress.progressSaveFailed(),false);
 assert.deepEqual((json(PROGRESS) as {plays:{play:string}[]}).plays.map(p=>p.play).sort(),['p1','p2','p3']);
 failKey=/physical_classes/;roster.createClass('막힌 반');assert.equal(roster.rosterSaveFailed(),true);assert.equal(roster.retryRoster(),false);failKey=null;assert.equal(roster.retryRoster(),true);assert.match(store.get(roster.CLASS_ROSTER_KEY)!,/막힌 반/);
});

test('가져오기 전 견주기: 반마다 지금과 파일을 나란히, 지워지는 반과 함께 바뀌는 것까지 보여 준다',async()=>{
 const file=await otherFile();seed();
 const parsed=await open(file.text),now=await backup.currentContents(true);assert.ok(now);
 assert.deepEqual(compareBackups(now,parsed),[
  {name:'우리 반',now:'12판 · 도장 3개 · ‘해 봤어요’ 표시 1개',next:'8판 · 도장 1개'},
  {name:'6학년 1반',now:'이 기기에 없어요',next:'0판 · 도장 4개 · ‘해 봤어요’ 표시 1개'},
  {name:'5학년 2반',now:'5판 · 도장 2개 · 연속 차시 2개 · ‘해 봤어요’ 표시 1개 · 이번 주 계획',next:'지워져요',lost:true},
  {name:'선생님 메모',now:'1개',next:'2개'},{name:'즐겨찾기',now:'1개',next:'1개'},
 ]);
 // 계정 기록에는 덤이 없다: 그대로 두는 '해 봤어요'와 계획은 사라지는 것처럼 적지 않는다.
 const cloud=backup.readBackupText(file.text)!,plain=await backup.currentContents(false);
 assert.deepEqual(compareBackups(plain!,cloud).map(r=>r.now),['12판 · 도장 3개','이 기기에 없어요','5판 · 도장 2개 · 연속 차시 2개']);
});

test('가져오기 → 되돌리기: 지운 반·메모·표시·계획·메달·리그전·반 목록·보관 표시까지 글자 하나 다르지 않게 돌아온다',async()=>{
 const file=await otherFile(),id=seed(),parsed=await open(file.text),before=all(),cls=roster.currentClassId();
 getBackupMark();
 const undo=backup.importBackup(parsed);assert.ok(undo);
 assert.equal(roster.currentClassId(),file.id);assert.equal(store.has(classStorageKey(JOURNEY,id)),false);assert.equal(store.has(ROOM_RECORDS_KEY),false);
 assert.deepEqual(json(FAVORITES_KEY),['sig-move-bingo']);assert.equal((json(PROGRESS) as {plays:unknown[]}).plays.length,8);assert.equal(progress.readProgress().plays.length,0,'화면도 새 반의 기록을 읽는다');
 // 가져온 뒤 다른 반을 골라 본 것은 새 기록이 아니다.
 roster.chooseClass('default');
 assert.equal(backup.undoImport(undo),'ok');assert.equal(all(),before);
 assert.equal(roster.currentClassId(),cls);assert.equal(progress.readProgress().plays.length,5);assert.equal(getBackupMark().at,7);
 // 비어 있던 기기로도 돌아간다(없던 자리는 다시 없앤다).
 reset();const empty=all(),again=backup.importBackup(parsed)!;assert.equal(backup.undoImport(again),'ok');assert.equal(all(),empty);assert.equal(roster.getRoster().classes.length,1);
});

test('가져온 뒤 새로 남긴 기록이 있으면 말없이 지우지 않는다. 알고 고르면(force) 되돌린다',async()=>{
 const file=await otherFile();
 const id=seed(),parsed=await open(file.text),before=all();
 const key=(cls:string,base:string)=>classStorageKey(base,cls);
 for(const change of [
  ()=>store.set(PROGRESS,JSON.stringify(plays(9,'f'))), // 다른 탭이 한 판을 더 남김
  ()=>store.set(NOTES_KEY,JSON.stringify({'tag-game':{caution:'새로 적음',tip:'',at:9}})),
  ()=>store.set(key(file.id,WEEK),JSON.stringify(pin())), // 새로 생긴 반에 적은 것
  ()=>roster.createClass('새로 만든 반'),
 ]){
  store.clear();for(const [k,v] of JSON.parse(before) as [string,string][])store.set(k,v);roster.reloadRoster();
  const undo=backup.importBackup(parsed)!;change();const changed=all();
  assert.equal(backup.undoImport(undo),'changed');assert.equal(all(),changed,'묻기 전에는 아무것도 바꾸지 않는다');
  assert.equal(backup.undoImport(undo,true),'ok');assert.equal(all(),before);
 }
 // 가져오기가 건드리지 않은 자리(파일에 없던 메달)에 새로 적은 것은 그대로 남고, 묻지도 않는다.
 const undo=backup.importBackup(parsed)!;store.set(MEDAL_KEY,JSON.stringify({홍팀:{gold:1,silver:0,bronze:0}}));
 assert.equal(backup.undoImport(undo),'ok');assert.deepEqual(json(MEDAL_KEY),{홍팀:{gold:1,silver:0,bronze:0}});assert.ok(store.has(key(id,WEEK)));
});

test('가져오다 어느 자리에서 막혀도 하나도 바뀌지 않는다: 반 목록·메모·판 기록, 꽉 찬 저장 공간',async()=>{
 const file=await otherFile();seed();const parsed=await open(file.text),before=all(),cls=roster.currentClassId();
 failOnce=true;
 for(const key of [/class_progress/,/class_journey/,/activity_notes/,/favorites/,/physical_classes/,/done_activities/]){
  failKey=key;assert.equal(backup.importBackup(parsed),null,String(key));assert.equal(all(),before,String(key));assert.equal(roster.currentClassId(),cls);
 }
 failOnce=false;denied=true;assert.equal(backup.importBackup(parsed),null);denied=false;assert.equal(all(),before);
 // 저장 공간이 모자라는 큰 파일
 const big=await open(JSON.stringify({...JSON.parse(file.text),device:{notes:Object.fromEntries(Array.from({length:200},(_,i)=>[`game-${i}`,{caution:'가'.repeat(300),tip:'',at:1}]))}}));
 quota=used()+2000;assert.equal(backup.applyBackup(big),false);assert.equal(all(),before);
 // 저장하지 못해 되돌리지 못하면 가져온 그대로 두고 알린다.
 quota=Infinity;const undo=backup.importBackup(parsed)!,after=all();failOnce=true;failKey=/class_progress/;
 assert.equal(backup.undoImport(undo),'storage');assert.equal(all(),after);failKey=null;assert.equal(backup.undoImport(undo),'ok');assert.equal(all(),before);
});

test('꽉 찬 저장 공간에서도 다 쓰면 들어갈 양이면 가져온다(줄어드는 자리부터 쓴다)',()=>{
 reset();store.set('a','x'.repeat(10));store.set('b','y'.repeat(100));quota=used();
 assert.equal(storageLib.swapStorage([['a','x'.repeat(90)],['b','y'.repeat(20)]]),true);
 assert.equal(storageLib.swapStorage([['a','x'.repeat(10)],['b','y'.repeat(100)]]),true,'되돌릴 때도');
 assert.equal(storageLib.swapStorage([['b',null],['a','x'.repeat(200)]]),false);assert.equal(store.get('b')?.length,100);assert.equal(store.get('a')?.length,10);
});

test('계정 맞춤 표시: 되돌리면 다른 기기가 올린 기록을 말없이 덮어쓰지 않고 다시 묻는다',async()=>{
 const file=await otherFile();seed();
 const parsed=backup.readBackupText(file.text)!,localKey=()=>contentKey(JSON.parse(backup.exportBackupText()));
 const SYNC=backup.SYNC_KEY,ask=(server:{key:string;at:string})=>decideSync(json(SYNC) as never,{key:localKey(),empty:false},server);
 // 다른 기기가 t2에 올린 기록과 부딪힌 상태에서 계정 기록을 가져왔다.
 store.set(SYNC,JSON.stringify({key:'old',serverAt:'t1',dismissedAt:null}));const mine=localKey();
 const undo=backup.importBackup(parsed)!,server={key:localKey(),at:'t2'};assert.equal(ask(server),'same');
 // 자동 보관이 '같다'고 적고, 반대로 이 기기가 자동 보관을 껐다.
 store.set(SYNC,JSON.stringify({key:server.key,serverAt:'t2',dismissedAt:null,off:true}));
 assert.equal(backup.undoImport(undo),'ok');assert.equal(localKey(),mine);
 assert.equal(ask(server),'conflict');assert.equal((json(SYNC) as {off?:boolean}).off,true,'그사이 끈 자동 보관은 그대로 꺼 둔다');
 // 가져온 파일을 이 기기가 계정에 올린 뒤 되돌리면, 내가 올린 것이니 묻지 않고 되돌린 기록을 다시 올린다.
 store.set(SYNC,JSON.stringify({key:mine,serverAt:'t1'}));
 const second=backup.importBackup(parsed)!;store.set(SYNC,JSON.stringify({key:localKey(),serverAt:'t3',dismissedAt:null,own:true}));const uploaded={key:localKey(),at:'t3'};
 assert.equal(backup.undoImport(second),'ok');assert.equal(ask(uploaded),'upload');
 // 가져온 뒤의 새 기록을 버리고 되돌렸으면 늘 묻는 쪽.
 assert.deepEqual(syncAfterUndo({key:'a',serverAt:'t1'},{key:'b',serverAt:'t3',own:true},true),{key:'a',serverAt:'t1',off:undefined});
 // 전에 이 기기가 올린 표시(own)가 있어도, 가져온 뒤 새로 올린 것이 없으면 가져오기 전으로 돌아가 다시 묻는다.
 assert.deepEqual(syncAfterUndo({key:'a',serverAt:'t1',own:true},{key:'a',serverAt:'t1',own:true,dismissedAt:'t2'}),{key:'a',serverAt:'t1',own:true,off:undefined});
 // 바뀐 것이 없으면 표시도 그대로 둔다.
 store.set(SYNC,JSON.stringify({key:mine,serverAt:'t1'}));const same=store.get(SYNC),third=backup.importBackup(parsed)!;backup.undoImport(third);assert.equal(store.get(SYNC),same);
});

test('계정에 새로 올리는 것이 없고, 되돌리기 자료는 저장하지도 보내지도 않는다',async()=>{
 seed();const text=backup.exportBackupText();assert.doesNotMatch(text,/지금 메모|"own"|"device"|"done"/);
 const file=await otherFile();seed();const n=store.size;const undo=backup.importBackup(await open(file.text))!;assert.ok(store.size<=n+8);assert.ok(![...store.values()].some(v=>v.includes('지금 메모')),'옛 기록을 저장소에 따로 남기지 않는다');backup.undoImport(undo);
 const sync=read('src/application/cloudAutoSync.ts');
 assert.match(sync,/if\(!still\|\|contentKey\(still\)!==key/,'계정을 읽는 사이 되돌렸으면 옛 비교로 정하지 않는다');
 // 계정에 올리는 곳은 한 곳이고, 기록 말고 더 보내는 것은 '메모를 지우기 전 저장 시각' 하나뿐이다(round 209).
 assert.equal(sync.match(/saveToAccount\(/g)?.length,1);assert.match(sync,/saveToAccount\(notesRemovedFrom\?\{notesRemovedFrom\}:\{\}\)/);
});

test('화면: 저장이 막히는 곳마다 같은 알림을 쓰고, 막혔을 때 저장했다고 말하지 않는다',()=>{
 const note=read('src/presentation/components/ActivityNote.tsx');
 assert.match(note,/setStatus\(!save\(caution,tip\)\?''/);assert.match(note,/<SaveFailed keys=\{\[NOTES_KEY\]\}/);
 for(const [file,key] of [['ActivityLibrary.tsx','FAVORITES_KEY'],['ActivityLibrary.tsx','doneKey'],['ActivityLibrary.tsx','GEAR_KEY'],['GameHub.tsx','FAVORITES_KEY'],['ClassScreenPage.tsx','doneKey'],['WeekPlanPage.tsx','pinKey'],['SportsClassroom.tsx','medalKey\\(\\)'],['SportsClassroom.tsx','seriesKey'],['ClassTools.tsx','leagueKey\\(\\)'],['SoloToday.tsx','SOLO_LOG_KEY']])
  assert.match(read(`src/presentation/${file}`),new RegExp(`<SaveFailed keys=\\{\\[${key}\\]\\}`),`${file} ${key}`);
 for(const file of ['SportsClassroom.tsx','components/ClassFeedbackSlot.tsx','components/low/LowStampBoard.tsx'])assert.match(read(`src/presentation/${file}`),/<SaveFailedNote [^>]*retry=\{retryProgress\}/,file);
 assert.match(read('src/presentation/GuidedClassroomControl.tsx'),/progressSaveFailed\(\) \? '' : `‘/,'수업방 마무리도 저장이 막혔으면 남겼다고 말하지 않는다');
 const css=read('src/presentation/components/SaveFailed.css');
 assert.match(css,/min-height:44px/);assert.match(css,/font-size:15px/);assert.doesNotMatch(css,/#[0-9a-f]{3,6}\b/i);
});

test('화면: 가져오기 확인은 견주는 표를 보이고, 두 곳 모두 되돌리기를 띄운다',()=>{
 for(const file of ['ClassSwitcher.tsx','CloudSyncPrompt.tsx']){const src=read(`src/presentation/components/${file}`);assert.match(src,/<BackupCompare parsed=/);assert.match(src,/<RestoreUndo place=/);assert.match(src,/restoreBackup\((pending|preview),/);assert.match(src,/가져온 뒤 \{UNDO_SECONDS\}초 안에는 되돌릴 수 있어요/);}
 const ui=read('src/presentation/components/BackupRestore.tsx');
 // 견주는 동안에도 파일 내용은 바로 보인다.
 assert.match(ui,/if\(!rows\)return <p [^>]*>\{from\} · \{backupSummary\(parsed\)\}/);
 assert.match(ui,/<UndoNotice /);assert.match(ui,/그 기록도 함께 사라져요/);
 assert.match(read('src/presentation/components/CloudSyncPrompt.tsx'),/if\(restoreBackup\(preview,'prompt',UNDO_SECONDS\)\)\{setNote\(''\);dismissPrompt\(\);\}else setImportFailed\(true\)/,'저장이 막혔으면 물음을 닫지 않는다');
});
