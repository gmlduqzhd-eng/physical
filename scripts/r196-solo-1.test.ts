import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {NOT_ALONE_IDS,SOLO_ACTIVITIES} from '../src/domain/activityShelves';
import {activityDetail} from '../src/presentation/activityDetail';
import {SOLO_KINDS,SOLO_PLAYS,drawThree,isSoloPlay,soloPlayPath,soloPlaysIn} from '../src/domain/solo/index';
import {HANDS,dodgeSet,duel,feintSet} from '../src/domain/solo/battles';
import {TALES,alarmTimes} from '../src/domain/solo/tales';
import {codeLocks,slotDigit,spotRounds} from '../src/domain/solo/riddles';
import {echoPatterns} from '../src/domain/solo/rhythms';
import {bestLine,tenGap,tenLine} from '../src/domain/solo/records';
import {addBest,addEnding,addPlay,friendCount,parseBook} from '../src/domain/solo/book';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {buttonWith,engineOf,playThrough} from './solo-player-for-test';

const read=(p:string)=>readFileSync(p,'utf8');
const TRIES=60;

test('놀이마다 진행 화면·친구·시범·안전이 있고, 규칙은 짧은 문장 세 줄이다',()=>{
 assert.equal(new Set(SOLO_PLAYS.map(p=>p.id)).size,SOLO_PLAYS.length);
 assert.equal(new Set(SOLO_PLAYS.map(p=>p.name)).size,SOLO_PLAYS.length);
 assert.equal(new Set(SOLO_PLAYS.map(p=>p.friend.name)).size,SOLO_PLAYS.length,'친구 이름은 모두 다르다');
 assert.equal(new Set(SOLO_PLAYS.map(p=>JSON.stringify([p.friend.color,p.friend.hat,p.friend.item]))).size,SOLO_PLAYS.length,'친구 모습은 모두 다르다');
 for(const p of SOLO_PLAYS){
  assert.match(p.id,new RegExp(`^solo-${p.kind}-[a-z]+$`));assert(engineOf(p.id),`${p.id} 진행 화면`);
  assert.equal(p.rules.length,3);for(const r of p.rules)assert(r.length<=32,`${p.id} ${r}`);
  assert(p.demo.length>0&&p.safety.length>0&&p.seated&&p.easy&&p.hard&&p.question&&p.noDevice,p.id);
  assert(p.goal.length<=40,p.goal);assert(p.minutes<=3,p.id);
  const all=JSON.stringify(p);assert.doesNotMatch(all,/성공|운동량|체력이|사고가|아동|심박/,p.id);
 }
});
test('종류마다 놀이가 있고, 한 명이 빈손이나 흔한 물건으로 할 수 있다',()=>{
 assert.equal(SOLO_KINDS.length,6);
 for(const k of SOLO_KINDS)if(k.id!=='make')assert(soloPlaysIn(k.id).length>0,k.id);
 for(const p of SOLO_PLAYS){
  const g=AVAILABLE_GAMES.find(x=>x.type===p.id);assert(g,p.id);assert.equal(g.playMode,'개인');
  assert(SOLO_ACTIVITIES.some(x=>x.type===p.id),`${p.id}는 더 많은 놀이에도 있다`);
  assert.deepEqual(activityDetail(g).rules,p.rules);
 }
 assert.deepEqual(SOLO_PLAYS.filter(p=>p.gear).map(p=>p.id).filter(id=>!/^solo-record-/.test(id)),[],'준비물은 내 기록에 도전에만');
});
test('혼자서는 할 수 없는 놀이 네 개는 혼자 목록에서만 빠지고 활동 찾기에는 남는다',()=>{
 assert.equal(NOT_ALONE_IDS.size,4);
 for(const id of NOT_ALONE_IDS){assert(AVAILABLE_GAMES.some(g=>g.type===id),id);assert(!SOLO_ACTIVITIES.some(g=>g.type===id),id);}
});
test('오늘의 뽑기: 서로 다른 종류 세 장, 안 해 본 놀이 먼저, 준비물 있는 놀이는 한 장까지',()=>{
 for(let i=0;i<TRIES;i++){
  const three=drawThree({});assert.equal(new Set(three.map(p=>p.id)).size,3);assert.equal(new Set(three.map(p=>p.kind)).size,3);assert(three.filter(p=>p.gear).length<=1);
 }
 const left=SOLO_PLAYS.filter(p=>p.kind==='battle').map(p=>p.id),played=Object.fromEntries(SOLO_PLAYS.filter(p=>!left.includes(p.id)).map(p=>[p.id,2]));
 for(let i=0;i<TRIES;i++)assert(left.includes(drawThree(played)[0].id),'안 해 본 놀이가 첫 장');
 const all=Object.fromEntries(SOLO_PLAYS.map(p=>[p.id,1]));assert.equal(drawThree(all).length,3,'모두 해 봤어도 세 장');
});
test('가위바위보의 승패와 속임수·공 피하기의 피할 쪽이 맞다',()=>{
 assert.equal(duel('rock','scissors'),'win');assert.equal(duel('scissors','paper'),'win');assert.equal(duel('paper','rock'),'win');
 assert.equal(duel('rock','paper'),'lose');for(const h of HANDS)assert.equal(duel(h.id,h.id),'draw');
 let fakes=0;
 for(let i=0;i<TRIES;i++){
  const feint=feintSet();assert.equal(feint.cues.length,8);
  feint.cues.forEach((c,n)=>{const goes=c.go.move==='stepLeft'?'left':'right',leans=c.ready.move==='leanLeft'?'left':'right';assert.equal(c.answer,goes==='left'?'right':'left');if(goes!==leans){fakes++;assert(n>0,'첫 번째는 속이지 않는다');}});
  for(const c of dodgeSet().cues)assert.equal(c.answer,{left:'right',right:'left',down:'down',center:'left'}[c.go.lane!]);
 }
 assert(fakes>TRIES*2);
});
test('모험: 모든 길이 결말까지 이어지고, 결말에 모두 닿을 수 있고, 되돌아가는 길이 없다',()=>{
 for(const [id,tale] of Object.entries(TALES)){
  assert(isSoloPlay(id));const ends=new Set<string>(),scenes=new Set<string>();
  const walk=(at:string,path:string[]):void=>{
   if(tale.endings[at]){ends.add(at);assert(path.length>=2&&path.length<=5,`${id} ${path.join('→')}`);return;}
   const scene=tale.scenes[at];assert(scene,`${id}: ${at} 장면이 없다`);assert(!path.includes(at),`${id}: ${at}에서 맴돈다`);scenes.add(at);
   if(typeof scene.next==='string')walk(scene.next,[...path,at]);
   else{assert(scene.next.length>=2&&scene.next.length<=3);assert.equal(new Set(scene.next.map(c=>c.label)).size,scene.next.length);for(const c of scene.next)walk(c.to,[...path,at]);}
  };
  for(const s of tale.starts)walk(s,[]);
  assert.equal(ends.size,Object.keys(tale.endings).length,`${id} 닿지 않는 결말`);assert(ends.size>=3);
  assert.equal(scenes.size,Object.keys(tale.scenes).length,`${id} 닿지 않는 장면`);
  for(const scene of Object.values(tale.scenes))for(let i=0;i<8;i++){const times=alarmTimes(scene);assert(times.every((t,n)=>t>0&&t<scene.seconds&&(n===0||t>times[n-1])),id);}
 }
});
test('수수께끼: 달라진 곳은 언제나 한 곳이고, 비밀번호는 외운 동작만으로 풀린다',()=>{
 for(let i=0;i<TRIES;i++){
  for(const r of spotRounds()){const keys=(['left','right','legs','lean'] as const).filter(k=>r.before[k]!==r.after[k]);assert.deepEqual(keys,[r.changed]);}
  const locks=codeLocks();assert.equal(locks.length,3);
  for(const l of locks){assert.equal(new Set(l.keys.map(k=>k.digit)).size,l.keys.length);assert.equal(l.answer,l.slots.map(slotDigit).join(''));assert.match(l.answer,/^[1-9]+$/);assert(l.slots.flat().every(k=>l.keys.includes(k)));}
 }
});
test('박자: 네 박마다 소리가 적어도 둘, 쉼으로 시작하지 않는다',()=>{
 for(let i=0;i<TRIES;i++){const p=echoPatterns();assert.equal(p.length,6);for(const bar of p){assert.equal(bar.length,4);assert.notEqual(bar[0],'rest');assert(bar.filter(b=>b!=='rest').length>=2);}}
});
test('기록은 지난번의 나와만 견주고, 도감은 이 기기에만 남는다',()=>{
 assert.equal(tenGap(10_000),0);assert.equal(tenGap(8_500),1.5);assert.match(tenLine(8_500),/빨/);assert.match(tenLine(12_000),/늦/);
 const say=(n:number)=>`${n}초`;assert.doesNotMatch([bestLine(2,undefined,'low',say),bestLine(1,2,'low',say),bestLine(3,2,'low',say)].join(),/친구|등|점/);
 let b=parseBook(null);b=addPlay(b,'solo-battle-rps','2027-01-01');b=addPlay(b,'solo-battle-rps','2027-01-01');
 assert.equal(b.cards['solo-battle-rps'],2);assert.equal(b.days.length,1);assert.equal(friendCount(b),1);
 const ten='solo-record-ten',sock='solo-record-sock:5';b=addBest(b,ten,3,'low');b=addBest(b,ten,5,'low');assert.equal(b.best[ten],3);b=addBest(b,sock,3,'high');b=addBest(b,sock,5,'high');assert.equal(b.best[sock],5);
 b=addEnding(b,'solo-tale-museum','roof');b=addEnding(b,'solo-tale-museum','roof');assert.deepEqual(b.ends['solo-tale-museum'],['roof']);
 assert.deepEqual(parseBook(JSON.parse(JSON.stringify(b))),b);for(const bad of [null,'{',[],{cards:5},{cards:{'solo-battle-rps':-1,'없는 놀이':2}}])assert.equal(friendCount(parseBook(bad)),0);
});

/* ── 끝까지 해 보기 ── */
test('온몸 가위바위보: 다섯 판을 하고 이긴 수를 그대로 말한다',()=>{
 let wins=0;
 const r=playThrough('solo-battle-rps',seen=>{const drop=HANDS.find(h=>seen.cue.includes(h.label))!,mine=HANDS.find(h=>duel(h.id,drop.id)==='win')!;wins++;return mine.id;});
 assert.equal(wins,5);assert.equal(r.outcome.metrics['이긴 판'],'5판');assert(r.seconds>=25&&r.seconds<=90,String(r.seconds));
});
test('속임수 대장·날아오는 공 피하기: 손대지 않아도 이어지고, 끝에 한 번만 묻는다',()=>{
 for(const id of ['solo-battle-feint','solo-battle-dodge']){
  let asked=0;const r=playThrough(id,(_,items)=>{asked++;assert.equal(items.length,4);return '1';});
  assert.equal(asked,1);assert.equal(Object.values(r.outcome.metrics)[0],'1~2번');assert(r.seconds>=25&&r.seconds<=100,`${id} ${r.seconds}`);
 }
});
test('한밤의 박물관: 불빛에 멈추고, 길을 고르면 결말이 나온다',()=>{
 const ends=new Set<string>();
 for(let i=0;i<14;i++){const r=playThrough('solo-tale-museum',(_,items)=>items[Math.floor(Math.random()*items.length)].id);ends.add(r.outcome.headline);assert(r.steps.includes('alarm')&&r.steps.includes('choose'));assert(r.seconds>=35&&r.seconds<=150,String(r.seconds));assert.match(String(r.outcome.metrics['찾은 결말']),/^4개 중 1개$/);}
 assert(ends.size>=2);
});
test('마음속 10초: 세 번 재고, 가장 가까운 때를 말한다',()=>{
 let from=0;
 const r=playThrough('solo-record-ten',()=>null,seen=>{if(seen.step==='run'){from||=seen.ms;if(seen.ms-from>=8900){from=0;return buttonWith(seen,'data-ten-stop');}return null;}return seen.step==='shown'?buttonWith(seen,'data-ten-next'):null;});
 assert.equal(String(r.outcome.metrics['세 번의 시간']).split(' · ').length,3);assert.match(String(r.outcome.metrics['가장 가까운 때']),/^1(\.\d)?초 차이$/);
});
test('양말 공 골인: 거리를 고르고 다섯 번, 누른 대로 센다',()=>{
 let n=0;const r=playThrough('solo-record-sock',seen=>seen.step==='level'?'3':++n%2?'yes':'no');
 assert.match(r.outcome.headline,/5번 가운데 3번/);assert.equal(n,5);
});
test('메아리 박자: 듣고 돌려주기를 여섯 번',()=>{
 const r=playThrough('solo-sound-echo',()=>'0');assert.equal(r.steps.filter(s=>s==='listen').length,6);assert.equal(r.steps.filter(s=>s==='mine').length,6);assert(r.seconds>=25&&r.seconds<=90,String(r.seconds));
});
test('달라진 한 곳: 맞힌 수를 그대로 말한다',()=>{
 let n=0;const r=playThrough('solo-riddle-spot',(seen,items)=>{const ok=String(seen.node.props['data-changed']);return ++n<=4?ok:items.find(i=>i.id!==ok)!.id;});
 assert.equal(r.outcome.metrics['찾은 곳'],'6번 중 4번');assert(r.seconds<=120);
});
test('몸 비밀번호: 화면에 나온 동작과 숫자만 보고 금고 세 개를 연다',()=>{
 const learned=new Map<string,number>();let digits:number[]=[],last='';
 const r=playThrough('solo-riddle-code',()=>null,seen=>{
  const learn=/^(.+) = (\d)$/.exec(seen.cue),title=seen.nodes.map(n=>n.props.title).find(t=>typeof t==='string') as string|undefined;
  if(seen.step==='learn'&&learn){learned.set(learn[1],+learn[2]);digits=[];last='';return null;}
  if(seen.step==='show'&&title){const key=`${seen.cue}|${title}|${seen.nodes.find(n=>n.props.step)?.props.step}`;if(key!==last){last=key;const d=learned.get(title.replace(/ 동작$/,''))!;if(seen.cue==='더하기!')digits[digits.length-1]+=d;else digits.push(d);}return null;}
  if(seen.step==='enter')return buttonWith(seen,'data-digit',digits[String(seen.node.props['data-typed']).length]);
  return null;
 });
 assert.equal(r.outcome.metrics['한 번에 연 금고'],'3개 중 3개');assert(r.seconds<=150,String(r.seconds));
});

/* ── 화면 이어 주기 ── */
test('혼자 해보기 첫 화면은 뽑기와 그림 여섯 개뿐이고, 예전 주소는 더 많은 놀이로 이어진다',()=>{
 const app=read('src/App.tsx'),home=read('src/presentation/SoloHome.tsx');
 for(const r of ['"/solo" element={<SoloHome />}','"/solo/more" element={<ActivityLibrary key="solo" solo />}','"/solo/kind/:kind"','"/solo/friends"'])assert(app.includes(r),r);
 assert.match(home,/if\(search\)return <Navigate replace to=\{`\/solo\/more\$\{search\}`\}\/>/);
 assert.equal(soloPlayPath('solo-tale-museum','/solo/kind/tale'),'/solo/play/solo-tale-museum?returnTo=%2Fsolo%2Fkind%2Ftale');
 assert(matchesActivitySearch(AVAILABLE_GAMES.find(g=>g.type==='solo-tale-museum')!,'한밤의 박물관'));assert(matchesActivitySearch(AVAILABLE_GAMES.find(g=>g.type==='solo-sound-echo')!,'소리로 놀기'));
});
test('혼자 하는 놀이의 결과 화면은 가려지지 않고, 학생 폰에서는 눌러야 기록된다',()=>{
 const page=read('src/presentation/GamePlayPage.tsx'),play=read('src/presentation/components/solo/SoloPlay.tsx');
 assert.match(page,/hidden=\{gameFinished && !showDetailedResult && !\(isSoloPlay\(gameType\) && !hasBattle\)\}/);
 assert.match(play,/if\(!pupil\)record\(result\);/);
});
