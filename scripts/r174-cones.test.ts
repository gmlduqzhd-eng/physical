import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createExpeditionRound,type ExpeditionRound} from '../src/domain/expeditionRules';
import {EXPEDITION_BY_ID,EXPEDITION_GAMES,type ExpeditionSpec} from '../src/domain/expeditionGames';
import {EXPEDITION_VARIANT_EQUIPMENT} from '../src/domain/expeditionClarity';
import {expeditionSay} from '../src/domain/expeditionSpeech';
import {buildExpedition,draftExpedition,parseExpeditionResume} from '../src/application/playResumeExpedition';
import {seededRandom} from '../src/domain/funLoop';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {isAvailableGame,variantsFor} from '../src/domain/gameLifecycle';
import {colorMark,layoutFor} from '../src/domain/layoutDiagrams';
import {PRINT_FOR_ACTIVITY,printSet} from '../src/domain/printSets';
import {isQuestId,makeQuestRound,QUEST_IDS,QUEST_META,type QuestRound} from '../src/domain/movementQuests';
import {makeMergedMovementRound,mergedMovementMeta,MERGED_MOVEMENT_IDS} from '../src/domain/mergedMovementVariants';
import {questSay} from '../src/domain/expeditionQuestSpeech';
import {splitQuestCue} from '../src/domain/questCueView';
import {PHONE_PLAYS} from '../src/domain/phonePlayCatalog';
import {classRoundView} from '../src/domain/phoneClassMode';
import {CLASSIC_CLASS_BRIEF} from '../src/domain/phonePlayClassicsMode';
import {LOW_PLAYS} from '../src/domain/lowPlays';
import {EXPRESSION_GAMES} from '../src/presentation/components/minigames/expression/expressionGamesData';
import {mainOf} from '../src/domain/todayMains';
import {gearNeeds} from '../src/domain/ownedGear';

const SEEDS=Array.from({length:60},(_,i)=>i*37+1);
const COLORS=['빨강','파랑','노랑','초록','보라','주황'] as const;
const SHAPE_OF:Record<string,string>={'●':'빨강','▲':'파랑','■':'노랑','◆':'초록','★':'보라','♥':'주황'};
const colorsIn=(text:string)=>COLORS.filter(c=>text.includes(c));
const game=(id:string)=>EXPEDITION_BY_ID.get(id)!;
const plan=(id:string,round:number,seed:number)=>draftExpedition(game(id),round,game(id).players,seed);
const calls=(p:ExpeditionRound)=>p.steps.map(s=>s.instruction);

/* ── 부른 것을 준비했는지 보는 자 ── */
interface Prepared {id:string;/** 준비물 글 전체 */gear:string;/** 진행 중 화면이 부르는 글 */called:string[];/** 물건이 아니라 화면 신호로만 쓰는 색·모양 */screenOnly?:boolean}
/** 준비물 글에 적힌 번호: '1~6', '3개(1~3번)'. */
function numbersIn(gear:string):number[]{
 const out:number[]=[];for(const m of gear.matchAll(/(\d+)~(\d+)(?!m|명|초|학년|\d)/g))for(let n=Number(m[1]);n<=Number(m[2]);n++)out.push(n);
 return out;
}
const PLACE=/(왼쪽|가운데|오른쪽|앞쪽|뒤쪽|앞|뒤) (?:(?:빨강|파랑|노랑|초록) )?(표식|표적|위치|문)/g;
/** 준비물에 없는 색·모양·번호·자리를 부르면 그 까닭을 돌려준다. */
function missing({gear,called,screenOnly}:Prepared):string[]{
 const bad=new Set<string>(),numbers=numbersIn(gear),names=colorsIn(gear);
 for(const text of called){
  if(!screenOnly){
   for(const c of colorsIn(text))if(!names.includes(c))bad.add(`색 ${c} «${text}»`);
   // 색 이름 없이 모양만 부르는 표식(● 동그라미). '정지 ■'와 '● 신호'는 화면 신호다.
   for(const [shape,color] of Object.entries(SHAPE_OF))if(text.replace(/정지 ■|[●▲■] 신호/g,'').includes(shape)&&!gear.includes(shape)&&!names.includes(color as typeof COLORS[number]))bad.add(`모양 ${shape} «${text}»`);
  }
  for(const m of text.matchAll(/(\d+)번 (?:정거장|표식|섬|칸|조각)/g))if(!numbers.includes(Number(m[1])))bad.add(`번호 ${m[1]} «${text}»`);
  for(const m of text.matchAll(PLACE)){
   const side=m[1].replace(/쪽$/,'');
   if(!new RegExp(side+'|'+(/왼|오른/.test(side)?'좌우|앞뒤좌우':/앞|뒤/.test(side)?'앞뒤좌우|사방':'가운데')).test(gear))bad.add(`자리 ${m[1]} «${text}»`);
  }
  for(const m of text.matchAll(/(토끼|곰|새) 표식/g))if(!gear.includes(m[1]))bad.add(`그림 ${m[1]} «${text}»`);
  if(/옆 표식/.test(text)&&!/옆|[2-9]개|세 표식/.test(gear))bad.add(`옆 표식 «${text}»`);
 }
 return [...bad];
}
/** 배치 그림에 부른 색·번호가 모두 있는지. */
function notDrawn(id:string,called:string[],screenOnly=false):string[]{
 const spec=layoutFor(id);if(!spec)return [];
 const drawn=[...spec.labels,...(spec.pile??[])].join(' '),bad=new Set<string>();
 for(const text of called){
  if(!screenOnly)for(const c of colorsIn(text))if(!drawn.includes(c))bad.add(`그림에 없는 색 ${c}`);
  for(const m of text.matchAll(/(\d+)번 (?:정거장|표식|섬|칸)/g))if(!spec.labels.includes(m[1]))bad.add(`그림에 없는 번호 ${m[1]}`);
  for(const m of text.matchAll(/(왼쪽|가운데|오른쪽) (?:표식|표적|위치)/g))if(!spec.labels.some(l=>l[0]===m[1][0]))bad.add(`그림에 없는 자리 ${m[1]}`);
 }
 return [...bad];
}
/** '색 콘 3개(빨강·파랑·노랑)'처럼 적은 개수가 색 이름과 맞는지. '4개(빨강 2개·파랑 2개)'와 '8개(… 2개씩)'도 읽는다. */
function miscounted(items:readonly string[]):string[]{
 return items.filter(item=>{
  const m=/(\d+)개\(([^)]*)\)/.exec(item);if(!m)return false;
  const names=colorsIn(m[2]);if(!names.length)return false;
  const each=/(\d+)개씩/.exec(m[2]),own=names.map(n=>Number(new RegExp(n+'[●▲■◆★♥]? (\\d+)개(?!씩)').exec(m[2])?.[1]??(each?each[1]:1)));
  return own.reduce((a,b)=>a+b,0)!==Number(m[1]);
 });
}

/* ── 원정 ── */
const inPlay=[...new Set(AVAILABLE_GAMES.flatMap(g=>[g.type,...variantsFor(g.type).map(v=>v.id)]))];
const expeditions=EXPEDITION_GAMES.filter(g=>g.kind==='B'&&inPlay.includes(g.id));
/** 화면에 뜨거나 고르게 하는 글 전부. */
const planTexts=(p:ExpeditionRound)=>[...p.steps.flatMap(s=>[s.title,s.instruction,...(s.beats??[])]),...p.roles.map(r=>r.replace(/^\d+번: /,'')),...p.targets.map(t=>t.label),...p.checks,...(p.secret??[]),...(p.question?[...p.question.options,...p.question.answer]:[]),...(p.wordCue?[p.wordCue.text]:[])];
const expeditionCalls=(g:ExpeditionSpec)=>{
 const out=new Set<string>();
 for(let round=0;round<g.rounds;round++)for(const seed of SEEDS)for(const t of planTexts(draftExpedition(g,round,g.players,seed)))out.add(t);
 return [...out];
};
/** 초록·파랑이 바닥 표식이 아니라 화면에 뜨는 신호인 활동. */
const SCREEN_SIGNALS:Record<string,string>={'exp-tablet-10':'초록·파랑은 화면 신호이고 표식을 찾아가지 않는다',red_green:'신호등 색은 화면에만 나온다'};

test('원정: 여러 번 뽑아도 준비물과 배치 그림에 없는 색·번호·자리를 부르지 않는다',()=>{
 assert.ok(expeditions.length>=45,`진행하거나 다른 방법으로 여는 원정을 모두 본다 (${expeditions.length})`);
 const bad:string[]=[];let coloured=0;
 for(const g of expeditions){
  const called=expeditionCalls(g),screenOnly=!!SCREEN_SIGNALS[g.id],gear=g.equipment.join(' / ');
  if(!screenOnly&&called.some(t=>colorsIn(t).length))coloured++;
  for(const why of [...missing({id:g.id,gear,called,screenOnly}),...notDrawn(g.id,called,screenOnly),...miscounted(g.equipment).map(i=>`개수 ${i}`)])bad.push(`${g.id} ${g.name}: ${why}`);
 }
 assert.deepEqual(bad,[]);
 assert.ok(coloured>=20,`색을 부르는 원정을 충분히 봤다 (${coloured})`);
});
test('같은 색을 두 번 가져오는 활동은 그만큼 준비한다',()=>{
 let most=0;
 for(const seed of SEEDS)for(let round=0;round<3;round++){const steps=calls(plan('exp-phone-09',round,seed));for(const c of COLORS)most=Math.max(most,steps.filter(s=>s.includes(c)).length);}
 assert.equal(most,2);assert.match(EXPEDITION_VARIANT_EQUIPMENT['exp-phone-09'].join(),/색 조각 8개\(빨강·파랑·노랑·초록 2개씩/);
});
test('숫자를 부르는 원정은 준비한 숫자만 부른다',()=>{
 for(const seed of SEEDS)for(let round=0;round<3;round++){
  const sum=plan('exp-phone-06',round,seed).question!;assert.ok(sum.answer.every(a=>numbersIn(game('exp-phone-06').equipment.join()).includes(Number(a))));
  for(const role of plan('exp-tablet-07',round,seed).roles)for(const n of role.split(': ')[1].split('→'))assert.ok(numbersIn(game('exp-tablet-07').equipment.join()).includes(Number(n)),role);
  assert.ok(plan('exp-tablet-40',round,seed).question!.options.every(o=>numbersIn(game('exp-tablet-40').equipment.join()).includes(parseInt(o))));
  // 4 × 4 바닥 길: 준비물에 적은 칸 수 안에서만 걷는다.
  for(const id of ['exp-phone-04','exp-tablet-04','exp-tablet-08']){const board=plan(id,round,seed).board!;assert.equal(board.size**2,16);assert.match(game(id).equipment.join(),/16칸\(4행 × 4열\)/);assert.ok(board.path.every(i=>i>=0&&i<16));}
 }
});

/* ── 점검에서 나온 다섯 활동 ── */
const TWO_COLOUR=['exp-phone-31','exp-phone-33','exp-phone-19','exp-phone-17','exp-phone-18','exp-phone-40','exp-tablet-25','exp-tablet-29'];
test('준비물 글이 색 이름과 개수를 그대로 말한다',()=>{
 const line=(id:string)=>game(id).equipment.join(' / ');
 assert.match(line('exp-phone-36'),/색 콘 3개\(빨강·파랑·노랑\)/);assert.match(line('exp-tablet-26'),/색 출구 표식 3개\(빨강·파랑·노랑\)/);
 assert.match(line('exp-phone-31'),/색 표적 2개\(빨강·파랑/);assert.match(line('exp-phone-33'),/문 표식 4개\(빨강 2개·파랑 2개\)/);assert.match(line('exp-phone-19'),/정거장 표식 2개\(빨강·파랑\)/);
 // 같은 글이 활동 카드·검색·준비물 고르기·오늘 수업에도 쓰인다.
 for(const id of ['exp-phone-36','exp-tablet-26','exp-phone-31','exp-phone-33','exp-phone-19'])assert.deepEqual(AVAILABLE_GAMES.find(g=>g.type===id)!.equipment,game(id).equipment,id);
 assert.deepEqual(mainOf('exp-phone-33')!.gear,game('exp-phone-33').equipment);
 assert.match(mainOf('target')!.gear.join(),/왼쪽·가운데·오른쪽/);
 // 괄호 안 색 이름이 따로 챙길 물건으로 세어지지 않는다.
 assert.deepEqual(gearNeeds(game('exp-phone-36')),[['ball'],['marker']]);assert.deepEqual(gearNeeds(game('exp-phone-33')),[['ball'],['marker']]);
 assert.deepEqual(gearNeeds(game('exp-phone-31')),[['beanbag'],['marker','hoop']]);
});
test('세 콘 드리블과 정지 신호 드리블은 라운드마다 준비한 세 색을 한 바퀴 돈다',()=>{
 for(const id of ['exp-phone-36','exp-tablet-26'])for(const seed of SEEDS){
  const laps=[0,1,2].map(round=>calls(plan(id,round,seed)).flatMap(colorsIn).filter((c,i,all)=>c!==all[i-1]));
  for(const lap of laps)assert.deepEqual([...lap].sort(),['노랑','빨강','파랑'],`${id} ${seed}`);
  assert.equal(new Set(laps.map(l=>l.join())).size,3,`${id}: 세 라운드의 길이 서로 다르다`);
  assert.deepEqual(layoutFor(id).labels,['빨강','파랑','노랑']);
 }
 // 콘마다 멈추는 단계와 라운드 길이는 그대로다.
 for(const round of [0,1,2]){const p=plan('exp-phone-36',round,5);assert.equal(p.steps.length,6);assert.equal(calls(p).filter(t=>/발바닥으로 공 멈추기/.test(t)).length,3);assert.deepEqual(p.targets,[{label:'안내된 구간을 수행한 수',goal:6}]);}
});
test('두 색 활동은 세 라운드 모두 같은 두 색을 쓰되 라운드마다 하는 일이 다르다',()=>{
 for(const id of TWO_COLOUR){
  const rounds=[0,1,2].map(round=>plan(id,round,3)),used=rounds.map(p=>[...new Set(p.steps.flatMap(s=>colorsIn(s.instruction)))].sort().join());
  assert.ok(used.every(u=>u==='빨강,파랑'||id==='exp-phone-18'&&/^(빨강|파랑)$/.test(u)),`${id}: ${used}`);
  assert.equal(new Set(rounds.map(p=>JSON.stringify(p.steps))).size,3,`${id}: 세 라운드가 서로 다르다`);
 }
 const last=(id:string)=>calls(plan(id,2,3)).join(' ');
 assert.match(last('exp-phone-31'),/빨강 ● 표적에 1개 던지기.*파랑 ▲ 표적에 2개 던지기.*모두 멈춘 뒤/);
 assert.match(last('exp-phone-33'),/빨강 ●, 파랑 ▲ 문에 번갈아.*역할 바꾸기.*파랑 ▲, 빨강 ● 문에 번갈아/);
 assert.match(last('exp-phone-19'),/빨강 ● 정거장에서 파랑 ▲ 정거장까지 옆걸음으로 갔다 와요/);
 // 2라운드는 다른 손부터 받는다.
 assert.equal(plan('exp-phone-19',0,1).steps[0].beats![1],'왼손 받기');assert.equal(plan('exp-phone-19',1,1).steps[0].beats![1],'오른손 받기');
 // 던지기 활동의 안전한 순서(모두 멈춘 뒤 줍기)는 라운드마다 남아 있다.
 for(const round of [0,1,2])assert.equal(calls(plan('exp-phone-31',round,1)).filter(t=>/회수 신호: 모두 멈춘 뒤/.test(t)).length,1);
});
test('세 번째 라운드에서 새로 부르는 말도 색과 개수를 소리로 들려준다',()=>{
 const said=(id:string,easy=false)=>plan(id,2,1).steps.map(s=>expeditionSay(game(id).spec,s,easy));
 assert.deepEqual(said('exp-phone-31').slice(0,2),['빨간 표적에 한 개 던져요!','파란 표적에 두 개 던져요!']);
 assert.equal(said('exp-phone-33')[0],'빨간 문, 파란 문에 번갈아 굴려요! 짝은 옆걸음으로 막아요.');assert.match(said('exp-phone-33',true)[2],/^파란 문, 빨간 문에 번갈아 살살/);
 assert.equal(said('exp-phone-19')[0],'빨간 곳에서 파란 곳까지 갔다 와요. 스카프는 손을 바꿔 받아요.');
});
test('같은 씨앗이면 어느 기기에서나 같은 길이 나온다',()=>{
 for(const g of expeditions)for(let round=0;round<g.rounds;round++)for(const seed of [1,2026,99999]){
  assert.deepEqual(draftExpedition(g,round,g.players,seed),draftExpedition(g,round,g.players,seed),g.id);
  assert.deepEqual(draftExpedition(g,round,g.players,seed),createExpeditionRound(g,round,g.players,seededRandom(seed*31+round)),g.id);
 }
});
test('고치기 전에 저장된 하던 판도 이어서 할 수 있다',()=>{
 // 예전 규칙으로 두 라운드를 마친 기록(라운드 확인 문장·목표 개수는 그때 그대로).
 const before:Record<string,{counts:number[];checks:string[]}>={
  'exp-phone-36':{counts:[6],checks:['콘마다 발바닥으로 공을 멈추어 봤어요.']},'exp-tablet-26':{counts:[6],checks:[]},
  'exp-phone-31':{counts:[3],checks:[]},'exp-phone-33':{counts:[3],checks:['공격과 수비를 모두 했어요.']},'exp-phone-19':{counts:[1],checks:[]},
 };
 for(const [id,old] of Object.entries(before)){
  const g=game(id),drafts=[11,22,33].map(seed=>({seed,gentle:false,pace:1}));
  const records=[1,2].map(round=>({round,kind:g.family,source:'self-report',participants:Array.from({length:g.players},(_,i)=>i+1),counts:old.counts,checks:old.checks,answer:[],correct:true,elapsedMs:30000,outcome:'complete'}));
  const back=parseExpeditionResume({step:2,data:{drafts,records,players:g.players,alternative:false,gentle:false,pace:1,compact:false,sound:true,source:'self-report'}},g,{min:1,max:4});
  assert.ok(back,`${id}: 이어 하기가 열린다`);assert.equal(back!.records.length,2);assert.deepEqual(back!.plans[2],buildExpedition(g,2,g.players,drafts[2]));
  // 깨진 기록은 오류 없이 이어 하기만 권하지 않는다.
  assert.equal(parseExpeditionResume({step:2,data:{drafts,records:records.map(r=>({...r,counts:[99]})),players:g.players,pace:1}},g,{min:1,max:4}),null);
 }
});

/* ── 신체 미션·합친 놀이·휴대폰·1~2학년·표현 ── */
const questTexts=(r:QuestRound)=>[r.title,r.goal,...r.cues,...(r.roles??[]),...(r.preview??[]),...(r.question?[...r.question.options,...r.question.answer]:[]),...(r.stimulus?[r.stimulus.text]:[])];
const SETTINGS=[false,true].flatMap(seated=>[false,true].flatMap(practice=>[2,4].flatMap(players=>[1,2,3,7,40,111].map(seed=>({seated,practice,players,seed,gentle:true})))));
function questCalls(make:(round:number,s:typeof SETTINGS[number],choice?:string)=>QuestRound):string[]{
 const out=new Set<string>();
 for(const s of SETTINGS)for(let round=0;round<3;round++){const first=make(round,s);for(const choice of [undefined,...first.choices.map(c=>c.id)])for(const t of questTexts(make(round,s,choice)))out.add(t);}
 return [...out];
}
test('신체 미션과 그 안에 합친 놀이도 준비한 색·번호·자리만 부른다',()=>{
 const bad:string[]=[],quests=QUEST_IDS.filter(id=>isAvailableGame(id));assert.equal(quests.length,21);
 for(const id of quests){
  const called=questCalls((round,s,choice)=>makeQuestRound(id,round,s,choice)),gear=QUEST_META[id].equipment!.join(' / '),screenOnly=!!SCREEN_SIGNALS[id];
  for(const why of [...missing({id,gear,called,screenOnly}),...notDrawn(id,called,screenOnly)])bad.push(`${id}: ${why}`);
 }
 const merged=MERGED_MOVEMENT_IDS.filter(id=>inPlay.includes(id)&&!isQuestId(id));assert.ok(merged.length>=30,`합친 놀이 ${merged.length}`);
 for(const id of merged){
  const meta=mergedMovementMeta(id)!,called=questCalls((round,s,choice)=>makeMergedMovementRound(id,round,s,choice));
  for(const why of missing({id,gear:meta.equipment!.join(' / '),called}))bad.push(`${id} ${meta.name}: ${why}`);
  // 괄호가 두 물건으로 잘리지 않는다.
  for(const item of meta.equipment!)assert.equal((item.match(/\(/g)??[]).length,(item.match(/\)/g)??[]).length,`${id}: ${item}`);
 }
 assert.deepEqual(bad,[]);
 // 기억한 짝 무늬처럼 답으로만 나오는 모양·숫자도 준비한 것이다.
 assert.match(mergedMovementMeta('card_match')!.equipment!.join(),/● ▲ ■ ◆/);
});
test('옆으로 한 걸음 가는 선반 미션은 준비하지 않은 표식을 부르지 않는다',()=>{
 const far=makeQuestRound('squat',0,SETTINGS[0],makeQuestRound('squat',0,SETTINGS[0]).choices[1].id).cues[0];
 assert.match(far,/^옆으로 한 걸음 · /);assert.match(questSay('squat',splitQuestCue(far).main,{seated:false,first:true}),/옆으로 한 걸음! .*에 놓아요\.$/);
});
test('콩주머니 표적 던지기는 고른 거리를 그대로 말하고, 준비하지 않은 멀고 가까운 표적을 부르지 않는다',()=>{
 const sides=['가운데','왼쪽','오른쪽'];
 for(const settings of SETTINGS)for(const round of [0,1,2])for(const [choice,standing,desk] of [['near','가까이에서','가까운 책상 표적'],['far','한 걸음 뒤에서','조금 먼 책상 표적']]){
  const p=makeQuestRound('target',round,settings,choice),label=p.choices.find(c=>c.id===choice)!.label;
  const throws=p.cues.filter(c=>!c.includes('모두 멈춘')).map(c=>splitQuestCue(c).main),said=throws.map(c=>questSay('target',c,{seated:settings.seated,first:false}));
  assert.equal(throws.length,3);
  if(settings.seated){
   assert.equal(label,desk);const cue=choice==='far'?'멀리 있는 책상 표적으로 공을 굴려요':'가까이 있는 책상 표적으로 공을 굴려요';
   for(const text of [...throws,...said])assert.ok(text.replace(/\.$/,'').endsWith(cue),text);
  }else{
   assert.equal(label,`${standing} 던지기`);
   for(const text of throws)assert.ok(text.endsWith(`${standing} ${sides[round]} 표적으로 콩주머니를 던져요`),text);
   for(const text of said)assert.equal(text,`${standing} ${sides[round]} 표적에 던져요!`);
   assert.doesNotMatch([label,...throws,...said].join(),/멀리|먼 표적|가까이 있는|가까운/);
  }
 }
});
test('휴대폰 놀이·1~2학년 놀이·표현 활동은 준비물에 없는 색 표식이나 번호 자리를 부르지 않는다',()=>{
 const bad:string[]=[];
 for(const p of PHONE_PLAYS.filter(p=>isAvailableGame(p.id))){
  const called=new Set<string>();for(const level of ['기본 방법','쉬운 방법','추가 도전'] as const)for(let round=0;round<3;round++)for(let seed=0;seed<30;seed++)for(const c of classRoundView(p,round,level,false,seed).cues)called.add(c);
  // 준비물 없는 놀이: 부르는 구석 번호는 시작 전 안내에 적혀 있어야 한다.
  const brief=CLASSIC_CLASS_BRIEF[p.id]??'';
  for(const t of called){for(const m of t.matchAll(/(\d)번 구석/g))if(!brief.includes(m[1]))bad.push(`${p.id}: ${t}`);if(/(빨강|파랑|노랑|초록|보라|주황)[^.]*(표식|콘)/.test(t))bad.push(`${p.id}: ${t}`);}
 }
 for(const p of LOW_PLAYS){const called=[p.goal,...p.rules,...p.steps.flatMap(s=>Object.values(s).filter((v):v is string=>typeof v==='string'))];for(const t of called)if(/(빨강|파랑|노랑|초록|빨간|파란|노란) ?(표식|콘|공|바구니)/.test(t)&&!colorsIn(p.equipment.join()).length)bad.push(`${p.id}: ${t}`);}
 for(const g of EXPRESSION_GAMES.filter(g=>isAvailableGame(g.id)))for(const s of g.steps){const t=[s.title,s.guide,s.actionTip].join(' ');if(/(빨강|파랑|노랑|초록)[^.]{0,6}(표식|콘|카드)|\d번 (표식|콘)/.test(t))bad.push(`${g.id}: ${t}`);}
 assert.deepEqual(bad,[]);
});

/* ── 인쇄물·그림 ── */
test('인쇄용 표식에는 그 활동이 부르는 색·모양·번호가 모두 있다',()=>{
 for(const [id,setId] of Object.entries(PRINT_FOR_ACTIVITY)){
  const g=EXPEDITION_BY_ID.get(id);if(!g&&!isQuestId(id))continue;
  const cards=printSet(setId)!.cards,labels=cards.map(c=>c.label??''),bigs=cards.map(c=>c.big);
  const called=g?expeditionCalls(g):questCalls((round,s,choice)=>makeQuestRound(id as typeof QUEST_IDS[number],round,s,choice));
  if(cards[0].label)for(const t of called){for(const c of colorsIn(t))assert.ok(labels.includes(c),`${id}: ${c}`);for(const shape of Object.keys(SHAPE_OF))if(t.includes(shape))assert.ok(bigs.includes(shape),`${id}: ${shape}`);}
  else for(const t of called)for(const m of t.matchAll(/(\d+)번 (?:표식|섬|칸)/g))assert.ok(bigs.includes(m[1]),`${id}: ${t}`);
 }
});
test('배치 그림의 색 표식은 화면과 같은 모양과 색 이름을 함께 보여 준다',()=>{
 for(const [shape,name] of Object.entries(SHAPE_OF)){assert.equal(colorMark(name)!.shape,shape);assert.equal(printSet('spots6')!.cards.find(c=>c.label===name)!.color,colorMark(name)!.color);}
 assert.equal(colorMark('빨강 문')!.name,'빨강');assert.equal(colorMark('빨강(첫째) 바구니'),null);assert.equal(colorMark('1'),null);
 assert.equal(layoutFor('exp-phone-33').gates,true);assert.deepEqual(layoutFor('exp-tablet-35').pile,['빨강','파랑','노랑','초록']);
 const tsx=readFileSync('src/presentation/components/LayoutDiagram.tsx','utf8');
 assert.match(tsx,/className="ld-shape"[^>]*>\{mark\.shape\}/);assert.match(tsx,/className="ld-name"[^>]*>\{label\}/);assert.match(tsx,/aria-label=\{`배치 그림: \$\{spec\.caption\}\$\{marks\.length/);
});
