import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {T0,app,bag,textIn,walk} from './today-for-test';

// round 181 (B): 수업 끝에 반이 다음 시간 판 규칙을 하나 고르고, 다음 수업은 그 놀이와 규칙으로 시작한다.
// 이 파일은 따로 도는 프로세스라 window를 가짜로 둔다(가상 데이터만 쓴다).
const store=new Map<string,string>();
const listeners=new Map<string,Set<(e:unknown)=>void>>();
(globalThis as {window?:unknown}).window={
 localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}},
 addEventListener:(type:string,fn:(e:unknown)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn);},
 removeEventListener:(type:string,fn:(e:unknown)=>void)=>{listeners.get(type)?.delete(fn);},
 dispatchEvent:(e:Event)=>{listeners.get(e.type)?.forEach(fn=>fn(e));return true;},
};
const json=(key:string)=>JSON.parse(store.get(key)??'null') as unknown;
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

const backup=await import('../src/application/classBackupStore');
const roster=await import('../src/application/classRosterStore');
const twistStore=await import('../src/application/classTwistStore');
const {classStorageKey,DEFAULT_CLASS_ID}=await import('../src/domain/classRoster');
const {parseBackup,buildBackup}=await import('../src/domain/classBackup');
const {contentKey}=await import('../src/domain/cloudSync');
const {parseClassTwist,pickedMain,reflectChoices,runTwist,startTwist}=await import('../src/domain/classTwist');
const {getTwist,twistsOf}=await import('../src/domain/signature/twists');
const {mainOf}=await import('../src/domain/todayMains');
const {DEFAULT_TODAY,GYM_SPACE,CLASSROOM_SPACE,advanceRun,buildTodayPlan,currentStage,keepRun,mainCandidates,plannedLessonPath,startRun,todayPlan,localDayKey}=await import('../src/domain/todayLesson');
type TodayRun=import('../src/domain/todayLesson').TodayRun;
type TodaySettings=import('../src/domain/todayLesson').TodaySettings;

const SIG='sig-signal-captain',KEY=twistStore.TWIST_BASE,MIN=60_000,DAY=24*60*MIN;
const MID:TodaySettings={...DEFAULT_TODAY,grade:'3~4학년군',space:GYM_SPACE};
/** mainId가 null이면 본게임을 직접 고르지 않은 수업. */
const lesson=(settings:TodaySettings=MID,mainId:string|null=SIG,now=T0):TodayRun=>({...startRun(buildTodayPlan({...settings,mainId:mainId??undefined},7),now),cls:'a'});
const toStage=(run:TodayRun,kind:string,now=T0+30*MIN):TodayRun=>{let r=run;while(currentStage(r)&&currentStage(r)!.kind!==kind)r=advanceRun(r,'done',now);assert.equal(currentStage(r)?.kind,kind);return r;};
const pick=(over:Record<string,unknown>={})=>({game:SIG,rule:'quiet',at:T0-7*DAY,...over});

test('고른 규칙 읽기: 모양이 맞는 것만 받고 쓴 표시는 true일 때만 남긴다',()=>{
 assert.deepEqual(parseClassTwist(pick()),pick());assert.deepEqual(parseClassTwist(pick({used:true,extra:1})),pick({used:true}));assert.deepEqual(parseClassTwist(pick({used:'yes'})),pick());
 for(const bad of [null,undefined,'x',3,[],{},pick({game:3}),pick({game:''}),pick({game:'A B'}),pick({rule:null}),pick({rule:'x'.repeat(41)}),pick({at:'1'}),pick({at:-1}),pick({at:Number.NaN}),pick({at:Infinity})])assert.equal(parseClassTwist(bad),null,JSON.stringify(bad));
 // 지금 없는 놀이·규칙은 읽히기는 해도 어디에도 쓰이지 않는다.
 const gone=parseClassTwist(pick({rule:'gone'}));assert(gone);assert.equal(pickedMain(gone,MID),undefined);assert.equal(runTwist(gone,toStage(lesson(),'main'),SIG,'a'),undefined);
});
test('수업 끝에 고를 세 장: 오늘 본게임이 판 규칙이 있는 놀이일 때만, 수업마다 같은 세 장이다',()=>{
 const run=lesson(),got=reflectChoices(run)!;assert.equal(got.game,SIG);assert.equal(got.cards.length,3);assert(got.cards.every(c=>twistsOf(SIG).includes(c)));
 assert.deepEqual(reflectChoices(toStage(run,'reflect')),got,'단계가 바뀌어도 같다');
 const tool=mainCandidates(MID.grade,MID.space,false).find(m=>m.kind==='tool')!;assert(tool);assert.equal(reflectChoices(lesson(MID,tool.id)),null,'공·도구 본게임에는 없다');
 assert.equal(reflectChoices({...run,planKey:'w1'}),null,'여러 차시 계획으로 연 수업에서는 고르지 않는다(다음 차시에 붙일 수 없다)');
 assert.equal(reflectChoices(lesson({...MID,grade:'1~2학년'},null)),null,'1~2학년 짧은 수업에는 없다');
});
test('다음 수업의 본게임: 안 쓴 규칙이 있고 그 놀이가 오늘 설정에 맞을 때만 그 놀이로 잡는다',()=>{
 assert.equal(pickedMain(pick(),MID)?.id,SIG);assert.equal(pickedMain(pick(),{...MID,space:CLASSROOM_SPACE})?.id,SIG);
 assert.equal(pickedMain(null,MID),undefined,'기록이 없는 기기');assert.equal(pickedMain(pick({used:true}),MID),undefined,'이미 쓴 규칙');
 assert.equal(pickedMain(pick(),{...MID,mainId:'sig-boss-raid'}),undefined,'선생님이 직접 고른 본게임이 먼저다');assert.equal(pickedMain(pick(),{...MID,mainId:SIG}),undefined);
 assert.equal(pickedMain(pick(),{...MID,grade:'1~2학년'}),undefined,'1~2학년 짧은 수업');
 // 첫 화면에 알릴 규칙: 오늘 본게임이 그 놀이일 때만(직접 고른 것이어도 첫 판에 붙으니 알린다).
 assert.equal(startTwist(pick(),{...MID,mainId:SIG},SIG),getTwist(SIG,'quiet'));assert.equal(startTwist(pick(),MID,'sig-boss-raid'),undefined);assert.equal(startTwist(pick({used:true}),MID,SIG),undefined);assert.equal(startTwist(null,MID,SIG),undefined);assert.equal(startTwist(pick(),MID,undefined),undefined);assert.equal(startTwist(pick(),{...MID,grade:'1~2학년'},SIG),undefined);
 // 학년·장소에 맞지 않는 놀이는 잡지 않는다.
 const fits=(s:TodaySettings)=>mainCandidates(s.grade,s.space,s.noGear).some(m=>m.id==='sig-stage-show');
 for(const s of [MID,{...MID,grade:'5~6학년군' as const},{...MID,space:CLASSROOM_SPACE}])assert.equal(pickedMain(pick({game:'sig-stage-show',rule:'slow'}),s)?.id,fits(s)?'sig-stage-show':undefined);
});
test('첫 판에 붙일 규칙: 이 수업보다 먼저 고른 안 쓴 규칙이고, 이 반이 새로 연 수업의 계획한 본게임일 때만이다',()=>{
 const main=toStage(lesson(),'main'),rule=getTwist(SIG,'quiet')!;
 assert.equal(runTwist(pick(),main,SIG,'a'),rule);
 assert.equal(runTwist(pick(),lesson(),SIG,'a'),undefined,'본게임 단계가 아니다');assert.equal(runTwist(pick(),main,'sig-boss-raid','a'),undefined);
 assert.equal(runTwist(pick({used:true}),main,SIG,'a'),undefined);assert.equal(runTwist(pick({at:main.startedAt}),main,SIG,'a'),undefined,'이 수업에서 고른 것은 다음 시간 것이다');
 assert.equal(runTwist(pick(),main,SIG,'b'),undefined,'다른 반');assert.equal(runTwist(pick(),{...main,cls:undefined},SIG,'a'),undefined);assert.equal(runTwist(pick(),null,SIG,'a'),undefined);
 // 여러 차시 계획으로 연 수업과 앞 수업을 이어받은 수업은 건드리지 않는다.
 assert.equal(runTwist(pick(),{...main,planKey:'a|/today?week=1'},SIG,'a'),undefined);assert.equal(runTwist(pick(),keepRun(main,{now:T0+40*MIN,cls:'a'}),SIG,'a'),undefined);
 // '다른 본게임'으로 연 놀이에는 붙이지 않는다(계획한 본게임만).
 assert.equal(runTwist(pick({game:'sig-boss-raid',rule:'count'}),{...main,extraMains:['sig-boss-raid']},'sig-boss-raid','a'),undefined);
});

test('저장: 반마다 하나, 다른 규칙을 고르면 바뀌고, 그 규칙으로 한 판을 기록했을 때만 쓴 것이 된다',()=>{
 store.clear();roster.reloadRoster();
 assert.equal(classStorageKey(KEY,DEFAULT_CLASS_ID),KEY);assert.equal(twistStore.readClassTwist(DEFAULT_CLASS_ID),null);
 twistStore.writeClassTwist(DEFAULT_CLASS_ID,pick());assert.deepEqual(json(KEY),pick());
 twistStore.writeClassTwist('b',pick({rule:'slow'}));assert.deepEqual(json(classStorageKey(KEY,'b')),pick({rule:'slow'}));assert.deepEqual(twistStore.readClassTwist(DEFAULT_CLASS_ID),pick(),'반마다 따로');
 twistStore.markClassTwistUsed(SIG,'slow');assert.deepEqual(json(KEY),pick(),'다른 규칙을 붙인 판은 세지 않는다');twistStore.markClassTwistUsed('sig-boss-raid','quiet');assert.deepEqual(json(KEY),pick());
 twistStore.markClassTwistUsed(SIG,'quiet');assert.deepEqual(json(KEY),pick({used:true}));assert.deepEqual(json(classStorageKey(KEY,'b')),pick({rule:'slow'}));
 twistStore.writeClassTwist(DEFAULT_CLASS_ID,null);assert.equal(store.has(KEY),false);
 store.set(KEY,'{깨진 값');assert.equal(twistStore.readClassTwist(DEFAULT_CLASS_ID),null);
});
test('반을 지우면 고른 규칙도 함께 지우고, 되돌리면 함께 돌아온다',()=>{
 store.clear();roster.reloadRoster();
 assert((roster.CLASS_DATA_KEYS as readonly string[]).includes(KEY));
 roster.createClass('3학년 2반');const b=roster.getRoster().classes.at(-1)!;assert.notEqual(b.id,DEFAULT_CLASS_ID);twistStore.writeClassTwist(b.id,pick({rule:'echo'}));twistStore.writeClassTwist(DEFAULT_CLASS_ID,pick());
 const gone=roster.deleteClass(b.id)!;assert(gone);assert.equal(store.has(classStorageKey(KEY,b.id)),false);assert.deepEqual(json(KEY),pick(),'다른 반 것은 그대로');
 assert.equal(roster.restoreClass(gone),'ok');assert.deepEqual(twistStore.readClassTwist(b.id),pick({rule:'echo'}));
});
test('보관·가져오기: 고른 규칙이 있는 반에만 칸이 생기고, 예전 파일도 그대로 읽힌다. 되돌리면 가져오기 전으로 돌아온다',()=>{
 store.clear();roster.reloadRoster();
 const plain=backup.exportBackupText(new Date(T0)),plainKey=contentKey(JSON.parse(plain));assert.doesNotMatch(plain,/twist/,'고른 것이 없으면 예전과 같은 모양이다');
 twistStore.writeClassTwist(DEFAULT_CLASS_ID,pick({used:true}));
 const text=backup.exportBackupText(new Date(T0)),file=backup.exportFileText(new Date(T0));
 assert.deepEqual(JSON.parse(text).classes[0].twist,pick({used:true}));assert.deepEqual(JSON.parse(file).classes[0].twist,pick({used:true}));assert.notEqual(contentKey(JSON.parse(text)),plainKey,'계정 기록과도 견준다');
 // 새 기기에서 가져오기.
 store.clear();roster.reloadRoster();const parsed=backup.readBackupText(text)!;assert.deepEqual(parsed.data.get(DEFAULT_CLASS_ID)!.twist,pick({used:true}));
 const undo=backup.importBackup(parsed)!;assert(undo);assert.deepEqual(twistStore.readClassTwist(DEFAULT_CLASS_ID),pick({used:true}));
 assert.equal(backup.undoImport(undo),'ok');assert.equal(store.has(KEY),false);
 // 예전 파일(칸이 없음): 읽히고, 가져오면 이 기기 반의 것이 남지 않는다. 되돌리면 돌아온다.
 twistStore.writeClassTwist(DEFAULT_CLASS_ID,pick({rule:'slow'}));
 const old=backup.readBackupText(plain)!;assert(old);assert.equal('twist' in old.data.get(DEFAULT_CLASS_ID)!,false);
 const undoOld=backup.importBackup(old)!;assert(undoOld);assert.equal(store.has(KEY),false);assert.equal(backup.undoImport(undoOld),'ok');assert.deepEqual(json(KEY),pick({rule:'slow'}));
 // 믿을 수 없는 값은 거른다.
 const made=buildBackup({classes:[{id:DEFAULT_CLASS_ID,name:'우리 반'}],current:DEFAULT_CLASS_ID},()=>({progress:null,journey:null,twist:{game:SIG,rule:3,at:1}}),'2026-11-23T00:00:00.000Z');assert.equal('twist' in made.classes[0],false);
 const dirty=JSON.parse(text);dirty.classes[0].twist={game:'<b>',rule:'quiet',at:1};assert.equal('twist' in parseBackup(dirty)!.data.get(DEFAULT_CLASS_ID)!,false);
});

// ── 진짜 화면 ─────────────────────────
const LOCAL=(cls='a')=>classStorageKey(KEY,cls);
const cards=(s:{all:ReturnType<typeof walk>})=>s.all.filter(n=>'data-twist-card' in n.props);
test("수업 끝 화면: '수업 끝내기' 아래에 세 장이 나오고, 누르면 적고 다른 것을 누르면 바뀐다. 고르지 않아도 끝낼 수 있다",async()=>{
 const run=toStage(lesson(),'reflect'),saved=bag(),a=await app('/today',{run,now:T0+31*MIN,saved});
 let s=a.show();const three=cards(s);assert.equal(three.length,3);assert.match(s.text,/다음 시간 규칙을 골라요\s*눈을 감고 손을 들어 정해요/);
 assert.deepEqual(three.map(n=>n.props['data-twist-card']),reflectChoices(run)!.cards.map(c=>c.id));assert(three.every(n=>n.props['aria-pressed']===false));
 const order=s.all.filter(n=>n.tag==='button').map(n=>textIn(n));assert(order.indexOf('수업 끝내기')>=0&&order.indexOf('수업 끝내기')<order.indexOf(textIn(three[0])),'끝내기 단추가 먼저다');
 const end=s.one('data-lesson-finish')!;assert.equal(end.props['data-step-next'],'confirm');assert.deepEqual(s.all.filter(n=>'data-step-next' in n.props).map(n=>textIn(n)),['수업 끝내기'],'스페이스는 끝내기 단추만 누른다');
 const [x,y]=reflectChoices(run)!.cards;
 s=a.click(new RegExp(`^${x.name}`));assert.deepEqual(JSON.parse(saved.getItem(LOCAL())!),{game:SIG,rule:x.id,at:T0+31*MIN});assert.deepEqual(cards(s).map(n=>n.props['aria-pressed']),[true,false,false]);
 s=a.click(new RegExp(`^${y.name}`));assert.equal(JSON.parse(saved.getItem(LOCAL())!).rule,y.id);assert.deepEqual(cards(s).map(n=>n.props['aria-pressed']),[false,true,false]);
 s=a.click(new RegExp(`^${y.name}`));assert.equal(saved.getItem(LOCAL()),null,'고른 카드를 다시 누르면 지운다');assert(cards(s).every(n=>n.props['aria-pressed']===false));
 // 지난 시간에 고른 것(이 수업보다 먼저)은 오늘 고른 것처럼 보이지 않는다.
 const old=bag(new Map([[LOCAL(),JSON.stringify(pick({rule:x.id}))]])),b=await app('/today',{run,now:T0+31*MIN,saved:old});assert(cards(b.show()).every(n=>n.props['aria-pressed']===false));
 // 고르지 않고 끝낸다.
 const c=await app('/today',{run,now:T0+31*MIN});c.click('data-lesson-finish');assert.notEqual(c.run()!.finishedAt,undefined);
 // 다른 단계에는 나오지 않는다. 1~2학년 짧은 수업과 판 규칙이 없는 본게임에도 없다.
 assert.equal(cards((await app('/today',{run:toStage(lesson(),'main'),now:T0+10*MIN})).show()).length,0);
 const low=toStage(lesson({...MID,grade:'1~2학년'},null),'reflect');assert.equal(cards((await app('/today',{run:low,now:T0+31*MIN})).show()).length,0);
 const tool=mainCandidates(MID.grade,MID.space,false).find(m=>m.kind==='tool')!;assert.equal(cards((await app('/today',{run:toStage(lesson(MID,tool.id),'reflect'),now:T0+31*MIN})).show()).length,0);
});
test('다음 수업 첫 화면: 안 쓴 규칙이 있으면 맨 위 한 줄로 알리고 그 놀이를 본게임으로 잡는다. 선생님이 고르거나 바꾸면 그쪽이 먼저다',async()=>{
 const settings=JSON.stringify(MID),seed=(over:Record<string,unknown>={},more:[string,string][]=[])=>bag(new Map<string,string>([['physical_today_settings_v1',settings],[LOCAL(),JSON.stringify(pick(over))],...more]));
 const mainOn=(s:{one:(attr:string)=>{props:Record<string,unknown>}|undefined})=>s.one('data-today-main')?.props['data-today-main'];
 // 그날 저절로 나올 본게임이 신호 대장이 아닌 날을 고른다(고른 규칙 때문에 바뀐 것을 보려고).
 let now=T0+DAY;while(todayPlan(localDayKey(now),MID,0,0,[]).stages.find(x=>x.kind==='main')?.gameId===SIG)now+=DAY;
 const plain=await app('/today',{now,saved:bag(new Map([['physical_today_settings_v1',settings]]))}),p=plain.show();assert.equal(p.has('data-our-twist'),false,'기록이 없는 기기');assert.notEqual(mainOn(p),SIG);const usual=mainOn(p);
 const a=await app('/today',{now,saved:seed()});let s=a.show();
 assert.equal(textIn(s.one('data-our-twist')!),`지난 시간에 우리 반이 고른 규칙으로 시작해요: ${mainOf(SIG)!.emoji} 신호 대장 · 말 없이`);assert.equal(mainOn(s),SIG);
 const first=s.all.findIndex(n=>'data-our-twist' in n.props),title=s.all.findIndex(n=>n.tag==='h1');assert(first>=0&&first<title,'맨 위 한 줄');
 // 시작하면 그 본게임으로 수업이 열린다(설정에 직접 고른 본게임으로 남지 않는다).
 a.click(/수업 시작/);const run=a.run()!;assert.equal(run.plan.stages.find(x=>x.kind==='main')!.gameId,SIG);assert.equal(run.plan.settings.mainId,undefined);assert.equal(run.cls,'a');assert.equal(runTwist(pick(),toStage(run,'main',now+6*MIN),SIG,'a'),getTwist(SIG,'quiet'));
 // '다른 활동으로'를 누르면 그날은 고른 규칙을 따르지 않는다(다시 열어도).
 const b=await app('/today',{now,saved:seed()});s=b.click(/다른 활동으로/);assert.equal(s.has('data-our-twist'),false);
 const again=await app('/today',{now,saved:b.saved});assert.equal(again.show().has('data-our-twist'),false);
 // 본게임을 직접 고르면 그것이 먼저다.
 const c=await app('/today',{now,saved:seed()});s=c.choose('sig-boss-raid');assert.equal(s.has('data-our-twist'),false);assert.equal(mainOn(s),'sig-boss-raid');
 const d=await app(`/today?main=sig-boss-raid`,{now,saved:seed()});s=d.show();assert.equal(s.has('data-our-twist'),false);assert.equal(mainOn(s),'sig-boss-raid');
 // 선생님이 바로 그 놀이를 골랐으면 첫 판에 규칙이 붙으니 한 줄도 나온다.
 s=(await app(`/today?main=${SIG}`,{now,saved:seed()})).show();assert.equal(s.has('data-our-twist'),true);assert.equal(mainOn(s),SIG);
 // 이미 쓴 규칙, 다른 반의 규칙, 1~2학년은 평소대로다.
 s=(await app('/today',{now,saved:seed({used:true})})).show();assert.equal(s.has('data-our-twist'),false);assert.equal(mainOn(s),usual);
 s=(await app('/today',{now,cls:'b',saved:seed()})).show();assert.equal(s.has('data-our-twist'),false);assert.equal(mainOn(s),usual);
 s=(await app('/today',{now,saved:bag(new Map([['physical_today_settings_v1',JSON.stringify({...MID,grade:'1~2학년'})],[LOCAL(),JSON.stringify(pick())]]))})).show();assert.equal(s.has('data-our-twist'),false);assert.equal(s.has('data-low-lesson'),true);
 // 여러 차시 계획에서 연 차시는 계획표 그대로다.
 for(const id of ['sig-boss-raid',SIG]){const planned=plannedLessonPath({no:2,settings:{...MID,mainId:id},seed:11});s=(await app(planned,{now,saved:seed()})).show();assert.equal(s.has('data-our-twist'),false);assert.equal(s.has('data-planned-lesson'),true);assert.equal(mainOn(s),id);}
});
test('화면 파일: 고른 규칙은 첫 화면 맨 위 한 줄과 끝내기 단추 아래 카드로만 들어간다',()=>{
 const src=read('src/presentation/TodayLesson.tsx');
 assert.match(src,/ourMain=planned\|\|shuffle\|\|step\?undefined:pickedMain\(ourPick,settings\)\?\.id;/);
 assert.match(src,/data-lesson-finish>수업 끝내기<\/button>[\s\S]{0,200}<TwistPicker run=\{run\}\/>/);
 assert.match(read('src/presentation/components/minigames/signature/SignaturePlay.tsx'),/if\(setup\.ours&&setup\.twist\)markClassTwistUsed\(game\.id,setup\.twist\);/);
});
