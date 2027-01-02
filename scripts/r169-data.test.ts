import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(p:string)=>readFileSync(p,'utf8');
// 이 파일은 따로 도는 프로세스라 window를 가짜로 둔다(가상 데이터만 쓴다).
const store=new Map<string,string>();
const listeners=new Map<string,Set<(e:unknown)=>void>>();
let failKey:RegExp|null=null;
(globalThis as {window?:unknown}).window={
 localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{if(failKey?.test(k))throw new Error('QuotaExceededError');store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}},
 addEventListener:(type:string,fn:(e:unknown)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn);},
 removeEventListener:(type:string,fn:(e:unknown)=>void)=>{listeners.get(type)?.delete(fn);},
 dispatchEvent:(e:Event)=>{listeners.get(e.type)?.forEach(fn=>fn(e));return true;},
};
/** 다른 탭이 저장소를 바꾼 것처럼: 값을 쓰고 storage 이벤트를 보낸다. */
const otherTab=(key:string,value:unknown,tell=true)=>{store.set(key,JSON.stringify(value));if(tell)listeners.get('storage')?.forEach(fn=>fn({key}));};
const json=(key:string)=>JSON.parse(store.get(key)??'null') as unknown;

const backup=await import('../src/application/classBackupStore');
const {parseBackupExtras}=await import('../src/application/classBackupExtras');
const roster=await import('../src/application/classRosterStore');
const {classStorageKey}=await import('../src/domain/classRoster');
const {backupSummary,deviceSummary,keptRecords,CLASS_RECORD_LABEL,DEVICE_RECORD_LABEL}=await import('../src/domain/classBackup');
const {contentKey}=await import('../src/domain/cloudSync');
const {NOTES_KEY}=await import('../src/application/activityNotes');
const {DONE_KEY}=await import('../src/application/doneActivities');
const {FAVORITES_KEY,parseFavorites,toggledFavorites}=await import('../src/application/useActivityFavorites');
const {GEAR_KEY}=await import('../src/domain/ownedGear');
const {MEDAL_KEY,awardMedals,readTally}=await import('../src/application/medalStore');
const league=await import('../src/application/leagueStore');
const {markSeries,SERIES_BASE}=await import('../src/application/sportSeriesStore');
const {buildWeekPlan,pinWeek,weekKeyOf}=await import('../src/domain/weekPlan');
const {DEFAULT_TODAY}=await import('../src/domain/todayLesson');
const {EMPTY_PROGRESS}=await import('../src/domain/classProgress');
const {JOURNEY_TOTAL,restoreStamps,sameStamps}=await import('../src/domain/classJourney');

const TERM='physical_term_plan_v1',WEEK='physical_week_plan_v1',JOURNEY='physical_class_journey_v1';
const pin=(now=Date.now())=>pinWeek(buildWeekPlan(DEFAULT_TODAY,3,EMPTY_PROGRESS,weekKeyOf(now)),now);
const NOTES={'sig-boss-raid':{caution:'콘 간격을 넓게',tip:'',at:5}};
/** 반 두 개와 모든 기록을 넣은 기기. 둘째 반의 id를 돌려준다. */
function seed():string{
 store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));
 roster.createClass('5학년 2반');const id=roster.currentClassId();
 store.set(JOURNEY,JSON.stringify([{kind:'play',date:'2026-11-01'}]));
 store.set(classStorageKey(JOURNEY,id),JSON.stringify([{kind:'sports',date:'2026-11-02'},{kind:'play',date:'2026-11-03'}]));
 store.set(DONE_KEY,JSON.stringify({'sig-boss-raid':true}));
 store.set(classStorageKey(DONE_KEY,id),JSON.stringify({'sig-move-bingo':true,'sig-signal-captain':false}));
 store.set(classStorageKey(WEEK,id),JSON.stringify(pin()));store.set(classStorageKey(TERM,id),JSON.stringify({v:1,grade:5,term:2,hours:2,orders:{}}));
 store.set(classStorageKey(SERIES_BASE,id),JSON.stringify({'badminton-3':[1]}));
 store.set(NOTES_KEY,JSON.stringify(NOTES));store.set(FAVORITES_KEY,JSON.stringify(['sig-boss-raid','sig-move-bingo']));
 store.set(GEAR_KEY,JSON.stringify(['marker','ball']));store.set(MEDAL_KEY,JSON.stringify({청팀:{gold:2,silver:0,bronze:1}}));
 store.set(classStorageKey(MEDAL_KEY,id),JSON.stringify({홍팀:{gold:1,silver:0,bronze:0}}));
 store.set(league.LEAGUE_KEY,JSON.stringify({teams:4,scores:{'0-1':[2,1]}}));
 return id;
}
const RECORDS=()=>JSON.stringify([...store].filter(([k])=>!/backup_mark/.test(k)).sort());

test('보관 파일의 저장 자리 이름은 화면이 쓰는 이름과 같다',()=>{
 assert.deepEqual(backup.DEVICE_RECORD_KEYS,{notes:NOTES_KEY,favorites:FAVORITES_KEY,gear:GEAR_KEY});
 for(const key of [MEDAL_KEY,league.LEAGUE_KEY])assert.ok((roster.CLASS_DATA_KEYS as readonly string[]).includes(key),'메달과 리그전은 반마다 따로 둔다');
 assert.ok((roster.CLASS_DATA_KEYS as readonly string[]).includes(DONE_KEY),'반을 지우면 해 봤어요 표시도 함께 지우고 되돌린다');
});

test('파일로 보관 → 새 기기에서 가져오기: 메모·해 봤어요·즐겨찾기·준비물·이번 주 계획·학기 계획·메달·리그전까지 그대로 돌아온다',async()=>{
 const id=seed(),before=RECORDS(),text=backup.exportFileText();
 store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));
 const parsed=await backup.readBackupFile(text);assert.ok(parsed&&parsed!=='offline');
 assert.match(backupSummary(parsed),/^우리 반: 0판 · 도장 1개 · ‘해 봤어요’ 표시 1개 · 종목 메달 3개 · 리그전 1경기 \/ 5학년 2반: 0판 · 도장 2개 · 연속 차시 1개 · ‘해 봤어요’ 표시 2개 · 이번 주 계획 · 학기 계획 · 종목 메달 1개$/);
 assert.equal(deviceSummary(parsed.extras!),'선생님 메모 1개 · 즐겨찾기 2개 · 가진 준비물 2가지');
 assert.deepEqual(keptRecords(parsed.extras!),[]);
 assert.equal(backup.applyBackup(parsed),true);
 // 비어 있던 기록 칸(progress)만 빈 모양으로 새로 생긴다.
 const after=new Map([...store].filter(([k])=>!/backup_mark|class_progress/.test(k)));
 assert.equal(JSON.stringify([...after].sort()),before);
 assert.deepEqual(json(classStorageKey(DONE_KEY,id)),{'sig-move-bingo':true,'sig-signal-captain':false});
});

test('계정에 올리는 내용은 예전과 똑같다: 메모도 표시도 없고, 비교 열쇠도 바뀌지 않는다',()=>{
 seed();const now=new Date('2026-12-23T00:00:00Z'),full=backup.exportBackupText(now),payload=JSON.parse(full);
 assert.deepEqual(Object.keys(payload),['kind','version','savedAt','current','classes']);
 assert.deepEqual(payload.classes.map((c:object)=>Object.keys(c)),[['id','name','progress','journey'],['id','name','progress','journey','series']]);
 assert.doesNotMatch(full,/콘 간격|sig-boss-raid|청팀|marker|"done"|"week"|physical_term|"hours"|"device"/);
 for(const key of [NOTES_KEY,FAVORITES_KEY,GEAR_KEY,MEDAL_KEY,league.LEAGUE_KEY,DONE_KEY])store.delete(key);
 for(const c of roster.getRoster().classes)[DONE_KEY,WEEK,TERM,MEDAL_KEY].forEach(base=>store.delete(classStorageKey(base,c.id)));
 assert.equal(backup.exportBackupText(now),full);assert.equal(contentKey(JSON.parse(backup.exportBackupText(now))),contentKey(payload));
 assert.match(read('src/application/classCloudStore.ts'),/const text=exportBackupText\(\);/);
 assert.doesNotMatch(read('src/application/classCloudStore.ts')+read('src/application/cloudAutoSync.ts'),/exportFileText|readBackupFile/);
});

test('예전 파일(덤이 없음)과 계정 기록은 그대로 읽히고, 메모·즐겨찾기·해 봤어요·계획·메달은 건드리지 않는다',async()=>{
 const id=seed(),old=backup.exportBackupText(),keep=[NOTES_KEY,FAVORITES_KEY,GEAR_KEY,MEDAL_KEY,league.LEAGUE_KEY,DONE_KEY,classStorageKey(DONE_KEY,id),classStorageKey(WEEK,id),classStorageKey(TERM,id)],values=keep.map(k=>store.get(k));
 store.set(JOURNEY,'[]');
 const parsed=await backup.readBackupFile(old);assert.ok(parsed&&parsed!=='offline');
 assert.equal(keptRecords(parsed.extras!).length,8);assert.equal(deviceSummary(parsed.extras!),'');
 assert.equal(backup.applyBackup(parsed),true);assert.deepEqual(keep.map(k=>store.get(k)),values);assert.equal((json(JOURNEY) as unknown[]).length,1);
 // 계정에서 가져온 것(덤 칸 자체가 없다)
 assert.equal(backup.applyBackup(backup.readBackupText(old)!),true);assert.deepEqual(keep.map(k=>store.get(k)),values);
});

test("새 파일에 '해 봤어요'나 계획이 한 반에만 있으면, 빈 반 아래에 이 기기의 옛것이 남지 않는다",async()=>{
 const id=seed();store.delete(DONE_KEY);const file=backup.exportFileText();
 store.set(DONE_KEY,JSON.stringify({'sig-boss-raid':true}));store.set(WEEK,JSON.stringify(pin()));store.set('physical_room_records_v1',JSON.stringify([{play:'room-1',cls:id}]));
 const parsed=await backup.readBackupFile(file);assert.ok(parsed&&parsed!=='offline');assert.equal(backup.applyBackup(parsed),true);
 assert.equal(store.has(DONE_KEY),false);assert.equal(store.has(WEEK),false);assert.ok(store.has(classStorageKey(DONE_KEY,id))&&store.has(classStorageKey(WEEK,id)));
 assert.equal(store.has('physical_room_records_v1'),false,'수업방 표시는 가져온 기록에서 다시 찾는다');
});

test('다른 탭에서 반 이름만 고치면 아직 저장하지 못한 판이 남는다',async()=>{
 const id=seed(),p=await import('../src/application/classProgressStore');roster.chooseClass('default');p.recordPlay('zigzag',1,'p1');
 failKey=/class_progress/;p.recordPlay('zigzag',2,'p2');assert.equal(p.progressSaveFailed(),true);
 const list=json(roster.CLASS_ROSTER_KEY) as {classes:{id:string;name:string}[]};list.classes.find(c=>c.id===id)!.name='이름만 바꾼 반';otherTab(roster.CLASS_ROSTER_KEY,list);
 assert.equal(roster.getRoster().classes.find(c=>c.id===id)?.name,'이름만 바꾼 반');failKey=null;p.recordPlay('zigzag',3,'p3');
 assert.deepEqual((json(p.CLASS_PROGRESS_KEY) as {plays:{play:string}[]}).plays.map(x=>x.play),['p1','p2','p3']);
});

test('파일에 없는 반은 미리 알리고, 가져오면 그 반의 기록(해 봤어요·계획 포함)을 함께 지운다',async()=>{
 store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));
 const one=backup.exportFileText(),id=seed(),parsed=await backup.readBackupFile(one);assert.ok(parsed&&parsed!=='offline');
 assert.deepEqual(backup.lostClasses(parsed).map(c=>c.name),['5학년 2반']);
 assert.equal(backup.applyBackup(parsed),true);
 assert.ok([...store.keys()].every(k=>!k.endsWith(`::${id}`)));assert.equal(store.get(NOTES_KEY),JSON.stringify(NOTES),'파일에 메모가 없으면 이 기기의 메모는 남는다');
});

test('가져오는 파일을 믿지 않는다: 모르는 번호·이상한 모양·지난주 계획은 거르고, 빈 칸은 없는 것으로 본다',()=>{
 const r={classes:[{id:'default',name:'우리 반'}],current:'default'},week=pin(Date.now()-8*86_400_000);
 const x=parseBackupExtras({classes:[{id:'default',done:{'sig-boss-raid':true,'<b>':true,x:'yes'},week}],device:{
  notes:{'bad key!':{caution:'a'},ok:{caution:'가'.repeat(900),tip:7}},favorites:['sig-boss-raid','없는 활동',3,'sig-boss-raid'],gear:['ball','폭탄'],
  medals:{청팀:{gold:-1,silver:2,bronze:'x'},해커:{gold:9}},league:{teams:4,scores:{'0-1':[1,2],'0-9':[1,1],'2-1':[1,1],'0-2':[1,-5],'__proto__':[1,1]}}}},r);
 // 메달·리그전을 모든 반이 함께 쓰던 때의 파일: 처음 반의 것으로 읽는다.
 assert.deepEqual(x.classes.get('default'),{done:{'sig-boss-raid':true},medals:{청팀:{gold:0,silver:2,bronze:0}},league:{teams:4,scores:{'0-1':[1,2]}}});
 assert.equal((x.device.notes!.ok as {caution:string}).caution.length,300);assert.deepEqual(Object.keys(x.device.notes!),['ok']);
 assert.deepEqual(x.device.favorites,['sig-boss-raid']);assert.deepEqual(x.device.gear,['ball']);
 assert.deepEqual(Object.keys(x.device).sort(),['favorites','gear','notes']);
 for(const raw of [null,'x',[],{classes:'x',device:[1]},{classes:[null],device:{notes:[],favorites:{},gear:null,medals:{청팀:{gold:0,silver:0,bronze:0}},league:{teams:99,scores:{}}}}]){
  const e=parseBackupExtras(raw,r);assert.equal(e.classes.size,0);assert.deepEqual(e.device,{});}
});

test('가져오다 저장이 막히면 모두 가져오기 전으로 돌려놓는다',async()=>{
 seed();const text=backup.exportFileText();
 store.set(NOTES_KEY,JSON.stringify({'tag-game':{caution:'지금 메모',tip:'',at:9}}));store.set(JOURNEY,'[]');
 const before=RECORDS(),parsed=await backup.readBackupFile(text);assert.ok(parsed&&parsed!=='offline');
 failKey=/league/;
 // 되돌릴 때는 막히지 않게(지운 만큼 자리가 생긴 것처럼) 한 번만 막는다.
 const local=(globalThis as unknown as {window:{localStorage:{setItem:(k:string,v:string)=>void}}}).window.localStorage,set=local.setItem;
 local.setItem=(k,v)=>{try{set(k,v);}catch(e){failKey=null;throw e;}};
 assert.equal(backup.applyBackup(parsed),false);local.setItem=set;
 assert.equal(RECORDS(),before);
});

test('즐겨찾기: 누른 것 하나만 바꾸고 다른 탭에서 고른 것은 남긴다. 화면을 열기만 해서는 저장하지 않는다',()=>{
 assert.deepEqual([...toggledFavorites(new Set(['sig-boss-raid']),'sig-move-bingo',true)],['sig-boss-raid','sig-move-bingo']);
 assert.deepEqual([...toggledFavorites(new Set(['sig-boss-raid','sig-move-bingo']),'sig-boss-raid',false)],['sig-move-bingo']);
 assert.deepEqual(parseFavorites('x'),[]);
 const src=read('src/application/useActivityFavorites.ts');
 assert.match(src,/toggledFavorites\(readFavorites\(\),type,!isFavorite\(type\)\)/);
 assert.equal(src.match(/writeStorage\(FAVORITES_KEY/g)?.length,1);assert.doesNotMatch(src,/useEffect\(\(\)=>\{writeStorage/);
});

test('원정 지도: 저장된 도장을 다시 읽어 더하고, 되돌려도 다른 탭의 새 도장은 남는다',()=>{
 const a={kind:'play',date:'2026-12-01'} as const,b={kind:'sports',date:'2026-12-02'} as const;
 assert.deepEqual(restoreStamps([a,a],[b]),[a,a,b]);assert.deepEqual(restoreStamps([a],[]),[a]);
 assert.equal(restoreStamps(Array(JOURNEY_TOTAL).fill(a),[b]),null,'넘치면 새 도장을 지우지 않고 되돌리지 않는다');
 assert.equal(sameStamps([a],[a]),true);assert.equal(sameStamps([a],[b]),false);assert.equal(sameStamps([a],[a,b]),false);
 const src=read('src/presentation/ClassJourney.tsx');
 assert.match(src,/const base=stored\(\);/);assert.match(src,/addStamp\(base,kind\)/);assert.match(src,/useStorageWatch\(JOURNEY_KEY,/);
});

test('메달·연속 차시·리그전: 다른 탭이 먼저 적은 것에 더하고, 리그전 되돌리기는 그 한 번만 되돌린다',()=>{
 store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));
 store.set(MEDAL_KEY,JSON.stringify({청팀:{gold:1,silver:0,bronze:0}}));awardMedals([{team:1,medal:'gold'}]);
 assert.deepEqual(readTally(),{청팀:{gold:1,silver:0,bronze:0},홍팀:{gold:1,silver:0,bronze:0}});
 markSeries('default','badminton-3',1,true);otherTab(SERIES_BASE,{'badminton-3':[1,2]});
 assert.deepEqual(markSeries('default','badminton-3',3,true),{'badminton-3':[1,2,3]});
 assert.deepEqual(markSeries('default','badminton-3',3,false),{'badminton-3':[1,2]});
 const m={home:1,away:0},step={match:m,side:0,amount:1,before:undefined,after:[0,1]} as const;
 assert.deepEqual(league.undoLeagueStep({teams:4,scores:{'0-1':[0,1],'2-3':[4,4]}},step),{teams:4,scores:{'2-3':[4,4]}},'처음 낸 점수는 기록 전으로');
 assert.deepEqual(league.undoLeagueStep({teams:4,scores:{'0-1':[2,1]}},step),{teams:4,scores:{'0-1':[2,0]}},'다른 탭에서 더한 점수는 남는다');
 assert.deepEqual(league.undoLeagueStep({teams:4,scores:{}},step),{teams:4,scores:{}});
 assert.equal(league.parseLeague({teams:4.5,scores:{}}),null);assert.deepEqual(league.readLeague(),{teams:4,scores:{}});
});

test('반 목록: 알림을 놓친 탭에서 반을 만들어도 다른 탭에서 만든 반이 남는다',()=>{
 store.clear();listeners.get('physical-device-cleared')?.forEach(fn=>fn({}));
 roster.getRoster();
 otherTab(roster.CLASS_ROSTER_KEY,{classes:[{id:'default',name:'우리 반'},{id:'aaaa1111',name:'다른 탭 반'}],current:'aaaa1111'},false);
 roster.createClass('이 탭 반');
 assert.deepEqual(roster.getRoster().classes.map(c=>c.name),['우리 반','다른 탭 반','이 탭 반']);
 otherTab(roster.CLASS_ROSTER_KEY,{classes:[{id:'default',name:'우리 반'}],current:'default'});
 assert.equal(roster.getRoster().classes.length,1,'반 고르기가 없는 화면에서도 다시 읽는다');
 // 저장이 막힌 동안에는 저장소의 옛 목록으로 돌아가지 않는다.
 failKey=/physical_classes/;roster.createClass('막힌 반');roster.createClass('막힌 반 2');failKey=null;
 assert.equal(roster.getRoster().classes.length,3);
});

test('두 탭: 저장 값을 보여 주는 화면은 모두 다른 탭의 변경을 지켜본다',()=>{
 for(const [file,key] of [['src/presentation/ClassJourney.tsx','JOURNEY_KEY'],['src/presentation/ClassTools.tsx','leagueKey\\(\\)'],['src/application/medalStore.ts','key'],['src/presentation/ActivityLibrary.tsx','GEAR_KEY'],['src/presentation/WeekPlanPage.tsx','pinKey'],['src/presentation/components/SportSeriesCard.tsx','classStorageKey\\(SERIES_BASE,classId\\)']])
  assert.match(read(file),new RegExp(`useStorageWatch\\(${key},`),file);
 for(const [file,key] of [['src/application/useActivityFavorites.ts','FAVORITES_KEY'],['src/application/activityNotes.ts','NOTES_KEY'],['src/application/doneActivities.ts','classKey\\(DONE_KEY\\)']])
  assert.match(read(file),new RegExp(`watchStorage\\(${key},on\\)`),file);
});

test('화면 문구: 파일에 담는 것과 계정에 올리지 않는 것을 적고, 안내도 같은 말을 한다',()=>{
 const ui=read('src/presentation/components/ClassSwitcher.tsx'),file=/data-backup-contents>([^<]*)</.exec(ui)![1],cloud=/data-cloud-contents>([^<]*)</.exec(ui)![1];
 for(const word of [...Object.values(DEVICE_RECORD_LABEL),...Object.values(CLASS_RECORD_LABEL),'한 줄 메모'])assert.ok(file.includes(word),word);
 for(const word of ['선생님 메모','한 줄 메모','‘해 봤어요’ 표시','이번 주 계획','즐겨찾기','준비물','메달','리그전'])assert.ok(cloud.split('만.')[1].includes(word),word);
 assert.match(cloud,/올리지 않으니/);
 assert.match(read('src/presentation/components/ActivityNote.tsx'),/서버로 보내지 않아요\. ‘기록 파일로 보관’을 누르면 그 파일에 함께 담겨요/);
 const privacy=read('src/presentation/PrivacyPage.tsx');assert.match(privacy,/선생님 메모와 반응에 붙인 한 줄 메모, 즐겨찾기[^<]*계정에 올리지 않습니다/);assert.match(privacy,/메모가 들어 있으니 파일은 선생님만/);
});
