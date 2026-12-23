import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PLAY_RESUME_TTL_MS,clearPlayResume,loadPlay,loadPlayResume,parseExpressionResume,parseLowResume,savePlayResume} from '../src/application/playResume';
import {parseQuestResume} from '../src/application/playResumeQuest';
import {buildExpedition,parseExpeditionResume,type ExpeditionDraft} from '../src/application/playResumeExpedition';
import {parsePhoneResume} from '../src/application/playResumePhone';
import {QUEST_IDS,QUEST_META,makeQuestRound,questDuration,questResult,type QuestId,type QuestRecord,type QuestSettings} from '../src/domain/movementQuests';
import {EXPEDITION_GAMES} from '../src/domain/expeditionGames';
import {checkExpeditionAnswer,type ExpeditionRecord,type ExpeditionRound} from '../src/domain/expeditionRules';
import {PHONE_PLAYS,PHONE_PLAY_BY_ID,phonePlayerRange,type PhoneRecord} from '../src/domain/phonePlayCatalog';
import {phoneMemoryTask} from '../src/domain/phoneTaskRules';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const store=new Map<string,string>(),place={pathname:'/play/jump',search:''};
Object.assign(globalThis,{window:{location:place},sessionStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}},localStorage:{getItem:(k:string)=>store.get(k)??null}});
const at=(path:string,search='')=>{place.pathname=path;place.search=search;};
const NOON=new Date(2026,10,3,12,0).getTime();
/** 저장했다가 다시 읽은 모양(JSON을 거친 값). */
const through=(id:string,step:number,data:Record<string,unknown>)=>{at('/play/'+id);savePlayResume(id,step,data);return loadPlayResume(id)!;};
beforeEach(()=>{store.clear();at('/play/jump');});

test('이어 하기는 이 탭에 2시간, 그날 안에서만 남는다',()=>{
 savePlayResume('jump',1,{a:1},NOON);
 assert.deepEqual(loadPlayResume('jump',NOON+PLAY_RESUME_TTL_MS),{step:1,data:{a:1}});
 assert.equal(loadPlayResume('zigzag',NOON),null,'다른 놀이의 판은 권하지 않는다');
 assert.equal(loadPlayResume('jump',NOON+PLAY_RESUME_TTL_MS+1),null);assert.equal(store.size,0,'지난 판은 지운다');
 const late=new Date(2026,10,3,23,50).getTime();savePlayResume('jump',1,{},late);assert.equal(loadPlayResume('jump',late+20*60000),null,'자정을 넘기면 다른 날');
 savePlayResume('jump',1,{},NOON);assert.equal(loadPlayResume('jump',NOON-1000),null,'시계가 거꾸로 간 값');
 savePlayResume('jump',1,{},NOON);clearPlayResume('jump');assert.equal(loadPlayResume('jump',NOON),null);
});

test('깨졌거나 모양이 틀린 값은 지우고 처음부터 연다',()=>{
 const key='play-resume:class:jump',good={v:1,id:'jump',at:NOON,stage:0,cls:'default',step:1,data:{}};
 store.set(key,JSON.stringify(good));assert(loadPlayResume('jump',NOON));
 for(const bad of ['{','null','[]','3',...[{v:2},{id:'x'},{at:'1'},{stage:5},{cls:'c2'},{cls:undefined},{step:-1},{step:1.5},{step:'1'},{data:null},{data:[]}].map(x=>JSON.stringify({...good,...x}))]){store.set(key,bad);assert.equal(loadPlayResume('jump',NOON),null,bad);assert(!store.has(key),bad);}
 savePlayResume('jump',1,{});assert.equal(loadPlay('jump',()=>{throw new Error('모양');}),null);assert.equal(store.size,0);
 savePlayResume('jump',1,{});assert.equal(loadPlay('jump',()=>null),null);assert.equal(store.size,0);
});

test('수업방 학생 화면에서는 적지도 권하지도 않고, 혼자 해 보기와 수업 화면은 따로 적는다',()=>{
 savePlayResume('jump',1,{});
 for(const [path,search] of [['/play/jump','?room=r&group=g&guided=1&mission=m'],['/mobile/r/g',''],['/hub','']]){at(path,search);assert.equal(loadPlayResume('jump'),null);savePlayResume('jump',2,{});clearPlayResume('jump');}
 assert.equal(store.size,1);
 at('/solo/play/jump');assert.equal(loadPlayResume('jump'),null);savePlayResume('jump',2,{});
 at('/play/jump','?returnTo=%2Ftoday');assert.equal(loadPlayResume('jump')!.step,1);
 at('/solo/play/jump');assert.equal(loadPlayResume('jump')!.step,2);
});

test('오늘 수업에서는 같은 단계의 판만 권한다(다음 반·다음 단계에는 나오지 않는다)',()=>{
 const run=(v:object|null)=>v?store.set('physical_today_run_v1',JSON.stringify(v)):store.delete('physical_today_run_v1');
 run({stageStartedAt:111});savePlayResume('jump',1,{});assert.equal(loadPlayResume('jump')!.step,1);
 run({stageStartedAt:222});assert.equal(loadPlayResume('jump'),null);
 savePlayResume('jump',1,{});run({stageStartedAt:222,finishedAt:333});assert.equal(loadPlayResume('jump'),null);
 savePlayResume('jump',1,{});run(null);assert.equal(loadPlayResume('jump')!.step,1);
 run({stageStartedAt:444});assert.equal(loadPlayResume('jump'),null);
});

test('활동 목록에서 바로 열어도 앞 반의 판을 다음 반에 권하지 않는다',()=>{
 const pick=(current:string)=>store.set('physical_classes_v1',JSON.stringify({v:1,current,classes:[]}));
 // 반을 만들지 않은 기기는 기본 반으로 본다. 나중에 반 목록이 저장돼도 같은 반이면 이어 한다.
 savePlayResume('jump',1,{});pick('default');assert.equal(loadPlayResume('jump')!.step,1);
 pick('c2');assert.equal(loadPlayResume('jump'),null);savePlayResume('jump',2,{});assert.equal(loadPlayResume('jump')!.step,2);
 // 혼자 해 보기는 반과 상관없다.
 at('/solo/play/jump');savePlayResume('jump',1,{});pick('default');assert.equal(loadPlayResume('jump')!.step,1);
});

const questBuild=(id:QuestId)=>(r:number,s:QuestSettings,c?:string)=>makeQuestRound(id,r,s,c);
const questRecord=(id:QuestId,s:QuestSettings,r:number):QuestRecord=>{const p=makeQuestRound(id,r,s),choice=p.decision?.answer??p.choices.find(c=>!c.path||!c.path.includes(p.blocked!))!.id,plan=makeQuestRound(id,r,s,choice);return {round:r,choice,outcome:'complete',retries:0,activeMs:plan.timing?plan.timing.targetSeconds*1000:questDuration(plan),...(plan.question?{answer:[...plan.question.answer]}:{})};};
test('신체 미션 전부: 확인한 작전 기록이 그대로 돌아오고 마지막 결과까지 받을 수 있다',()=>{
 for(const id of QUEST_IDS){
  const meta=QUEST_META[id],s:QuestSettings={seated:false,gentle:true,practice:!meta.team,players:Math.min(3,meta.maxPlayers??4),seed:417},opts={solo:false,team:!!meta.team,maxPlayers:meta.maxPlayers??4,build:questBuild(id)};
  const all=[0,1,2].map(r=>questRecord(id,s,r)),data={settings:s,records:all.slice(0,2),pace:1.3,compact:false,sound:true,voice:false};
  const back=parseQuestResume(through(id,2,data),opts)!;assert(back,id);assert.deepEqual(back.records,data.records,id);assert.deepEqual(back.settings,s);assert.equal(back.pace,1.3);
  assert.equal(questResult(id,back.settings,[...back.records,all[2]])?.amount,questResult(id,s,all)?.amount,id);
  assert.equal(parseQuestResume(through(id,1,data),opts),null,'기록 수와 과제가 다르면 버린다');
  assert.equal(parseQuestResume(through(id,2,{...data,records:[all[0],all[0]]}),opts),null,'같은 작전이 두 번 들어가지 않는다');
  assert.equal(parseQuestResume(through(id,2,{...data,records:[{...all[0],activeMs:0},all[1]]}),opts),null);
  assert.equal(parseQuestResume(through(id,2,{...data,records:[{...all[0],choice:'없는 방법'},all[1]]}),opts),null);
  assert.equal(parseQuestResume(through(id,2,{...data,settings:{...s,players:40}}),opts),null);
  assert.equal(parseQuestResume(through(id,2,{...data,pace:9}),opts),null);
  assert.equal(parseQuestResume({step:0,data:{...data,records:[]}},opts),null,'기록이 없으면 이어 할 것도 없다');
 }
});

const expeditionRecord=(game:typeof EXPEDITION_GAMES[number],plan:ExpeditionRound,i:number):ExpeditionRecord=>{
 const answer=plan.allocation?plan.allocation.counts.map(String):plan.kind==='unique'?plan.question!.options.slice(0,game.players):plan.kind==='choice'?[plan.question!.options[0]]:[...plan.question?.answer??[]];
 return {round:i+1,kind:plan.kind,source:'self-report',participants:Array.from({length:game.players},(_,j)=>j+1),counts:plan.targets.map(t=>t.goal),checks:[...plan.checks],answer,correct:checkExpeditionAnswer(game,plan,answer,game.players),outcome:'complete',alternative:false,gentle:false,elapsedMs:(plan.targetSeconds||12)*1000,...(plan.timing==='arrival'?{arrivals:Array(game.players).fill(12000)}:{})};
};
test('원정 전부: 같은 씨앗이면 같은 라운드가 다시 만들어지고 확인한 기록이 돌아온다',()=>{
 for(const game of EXPEDITION_GAMES.filter(g=>g.kind==='B'&&g.rounds>1)){
  const range={min:game.players,max:game.players},drafts:ExpeditionDraft[]=Array.from({length:game.rounds},()=>({seed:987654321,gentle:false,pace:1})),plans=drafts.map((d,i)=>buildExpedition(game,i,game.players,d));
  assert.deepEqual(drafts.map((d,i)=>buildExpedition(game,i,game.players,d)),plans,game.id);
  const data={drafts,records:[expeditionRecord(game,plans[0],0)],players:game.players,alternative:false,gentle:false,pace:1,compact:false,sound:true,source:'self-report'};
  const back=parseExpeditionResume(through(game.id,1,data),game,range)!;assert(back,game.id);
  assert.deepEqual(back.plans,plans,game.id);assert.deepEqual(back.records,data.records,game.id);
  assert.equal(parseExpeditionResume(through(game.id,1,{...data,records:[]}),game,range),null);
  assert.equal(parseExpeditionResume(through(game.id,1,{...data,records:[{...data.records[0],round:2}]}),game,range),null);
  assert.equal(parseExpeditionResume(through(game.id,1,{...data,drafts:drafts.slice(1)}),game,range),null);
  assert.equal(parseExpeditionResume(through(game.id,1,{...data,players:9}),game,range),null);
  assert.equal(parseExpeditionResume(through(game.id,game.rounds,{...data,records:plans.map((p,i)=>expeditionRecord(game,p,i))}),game,range),null,'다 한 판은 권하지 않는다');
 }
});

test('준비물 없는 놀이: 과제마다 기록과 반 전체 진행을 나눠 되돌린다',()=>{
 const common={seated:false,level:'기본 방법',pace:1,compact:false,sound:true,voice:false,bingo:[true]};
 for(const p of PHONE_PLAYS){
  const players=phonePlayerRange(p).min,rec=(round:number):PhoneRecord=>({round,outcome:'partial',elapsedMs:p.kind==='estimate'?8000:p.seconds*1000,count:0,answer:[],participants:[1]});
  const back=parsePhoneResume(through(p.id,2,{...common,mode:'device',players,records:[rec(0),rec(1)]}),p,false);
  assert(back?.mode==='device',p.id);assert.equal(back.records.length,2);assert.equal(back.bingo.length,9);
  assert.equal(parsePhoneResume(through(p.id,2,{...common,mode:'device',players,records:[rec(0),rec(0)]}),p,false),null);
  const run={...common,mode:'class',taskSeconds:45,seed:123,movedMs:9000};
  assert.equal(parsePhoneResume(through(p.id,1,run),p,false)?.mode,'class');assert.equal(parsePhoneResume(through(p.id,1,run),p,true),null,'혼자 해 보기에는 반 전체 진행이 없다');
 }
 const p=PHONE_PLAY_BY_ID.get('phone-play-102')!,run={...common,mode:'class',taskSeconds:45,seed:123,movedMs:9000};
 for(const bad of [{taskSeconds:7},{seed:-1},{movedMs:'9'},{level:'아무거나'},{pace:0},{bingo:null},{mode:'x'}])assert.equal(parsePhoneResume(through(p.id,1,{...run,...bad}),p,false),null,JSON.stringify(bad));
 assert.equal(parsePhoneResume({step:0,data:run},p,false),null,'첫 과제에서는 권하지 않는다');assert.equal(parsePhoneResume({step:4,data:run},p,false),null);
 const memory=PHONE_PLAYS.find(x=>x.kind==='memory')!,n=phonePlayerRange(memory).min,full:PhoneRecord={round:0,outcome:'complete',elapsedMs:memory.seconds*1000,count:0,answer:phoneMemoryTask(memory,0).expected,participants:Array.from({length:n},(_,i)=>i+1)};
 const device={...common,mode:'device',players:n};
 assert(parsePhoneResume(through(memory.id,1,{...device,records:[full]}),memory,false));
 assert.equal(parsePhoneResume(through(memory.id,1,{...device,records:[{...full,answer:[]}]}),memory,false),null,'틀린 답을 성공으로 되돌리지 않는다');
});

test('표현 활동과 1~2학년 놀이: 둘째 동작부터만 권하고 범위를 벗어난 값은 버린다',()=>{
 const e={seconds:[20,5,'x'],total:25,group:1,small:true,pace:1.3,video:false};
 assert.deepEqual(parseExpressionResume(through('weather_dance',1,e),4),{step:1,seconds:[20,5,0,0],total:25,group:1,small:true,pace:1.3,video:false});
 assert(parseExpressionResume({step:4,data:e},4),'돌아보기 화면');assert.equal(parseExpressionResume({step:5,data:e},4),null);assert.equal(parseExpressionResume({step:0,data:e},4),null);assert(parseExpressionResume({step:0,data:{...e,group:2}},4),'둘째 모둠의 첫 단계');
 const l={done:[0,1,1,77],round:0,hard:false,seated:true,slow:false,movedMs:12000};
 assert.deepEqual(parseLowResume(through('low-animal-parade',2,l),6),{step:2,done:[0,1],round:0,hard:false,seated:true,slow:false,movedMs:12000});
 assert.equal(parseLowResume({step:0,data:l},6),null);assert(parseLowResume({step:0,data:{...l,round:1}},6));assert.equal(parseLowResume({step:6,data:l},6),null);assert.equal(parseLowResume({step:2,data:{...l,movedMs:NaN}},6),null);
});

test('낭독기 알림 칸에는 1초마다 바뀌는 남은 시간이 없고, 진행 화면마다 초점을 받는 제목이 있다',()=>{
 const dir='src/presentation/components/minigames/',quest=read(dir+'common/MovementQuest.tsx'),expedition=read(dir+'expedition/ExpeditionActivity.tsx'),phone=read(dir+'common/PhonePlay.tsx'),group=read(dir+'common/PhonePlayClass.tsx'),expression=read(dir+'common/ExpressionActivityLayout.tsx');
 const live=quest.slice(quest.indexOf('<div className="mq-focus-main" role="status"'),quest.indexOf('{map&&<LiveMap'));assert(live.length>100);assert.doesNotMatch(live,/초 남음|mq-focus-time/);
 for(const s of [expedition,phone,group]){assert.match(s,/<p className="sr-only" role="status">\{announce\}<\/p>/);const a=s.slice(s.indexOf('const announce='));assert.doesNotMatch(a.slice(0,a.indexOf('\n')).replaceAll('current.seconds-seconds',''),/\bleft\b|remaining|초/);}
 assert.match(expedition,/<div className="expedition-signal expedition-now">/);assert.match(quest,/role="heading" aria-level=\{1\} ref=\{title\}[^>]*mq-focus-title/);assert.match(phone,/<div className="pp-signal">\s*<p role="heading" aria-level=\{2\} ref=\{title\}/);assert.doesNotMatch(phone,/className="pp-signal" role="status"/);assert.doesNotMatch(expression,/expression-countdown-number[^>]*aria-live/);
 for(const s of [quest,expedition,phone,group,expression]){assert.match(s,/useStepFocus\(title/);assert.match(s,/<h[123] (?:key=\S+ )?ref=\{[^>]*title[^>]*tabIndex=\{-1\} data-play-title/);}
 assert.match(read('src/application/useStepFocus.ts'),/preventScroll:true/);assert.match(read('src/presentation/components/PlayResumeCard.css'),/\[data-play-title\]:focus\{outline:none\}/);
});
