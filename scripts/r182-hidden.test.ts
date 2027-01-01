// round 182: 우리 반 보스전 — 약점 둘이 나오는 '숨은 차례'(왔다 갔다·두 번씩)와 쉬는 신호의 물음.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {comboFull,createFunState,reduce,seededRandom,type FunHooks,type FunState} from '../src/domain/funLoop';
import {BOSSES,BOSSES_PER_RAID,WIN_TARGET,bossDamage,bossRaid,bossStatus,bossTotalHp,bossesFor,raidOdds,raidPlan,weakAt,weakCueSeconds,type Boss} from '../src/domain/signature/sig-boss-raid';
import {AGAIN,ASK_NEXT,TURNS,TURN_NAME,turnStep,turnsFor} from '../src/domain/signature/sig-boss-hidden';
import {twistsOf} from '../src/domain/signature/twists';
import type {SignatureCueContext} from '../src/domain/signature/types';
import {cueOf} from '../src/presentation/components/minigames/signature/signatureCue';

const timing=bossRaid.timing;
const ctxOf=(s:FunState,over:Partial<SignatureCueContext>={}):SignatureCueContext=>({phase:s.phase as 'play',index:s.cueIndex,seed:s.seed,reversed:false,frozen:false,seated:false,teams:s.teams,state:s,...over});
const playing=(seed:number,teams=2)=>({...createFunState({teams,timing,seed,skipDemo:true}),phase:'play'}) as FunState;
const SEEDS=Array.from({length:4000},(_,i)=>i+1);
/** b번째 보스와 싸우는 상태(앞 보스들은 0번 신호에서 물리친 것으로 둔다). */
const fighting=(seed:number,b:number,phase:'play'|'climax'='climax'):FunState=>{const hp=bossesFor(2,timing,seed),before=hp.slice(0,b).reduce((n,x)=>n+x.hp,0);return {...playing(seed),phase,cueHits:before?{'play:0':before}:{}};};
/** HP가 같아야 하는 판의 이름(scripts/r181-boss와 같은 규칙): 자리마다의 신호 길이, 길이가 다른 보스가 두 번씩이면 '='. */
const patternOf=(bosses:readonly Pick<Boss,'weaks'|'turn'>[])=>bosses.map(b=>{const l=b.weaks.map(w=>weakCueSeconds(w,timing));return `${l.join()}${b.turn==='pair'&&new Set(l).size>1?'=':''}`;}).join('/');

test('차례 규칙은 왔다 갔다·두 번씩 두 가지뿐이고, 보스마다 씨앗으로 정해진다. 첫 보스는 늘 왔다 갔다',()=>{
 assert.deepEqual([...TURNS],['swing','pair']);assert.deepEqual(TURN_NAME,{swing:'왔다 갔다',pair:'두 번씩'});
 const combos:Record<string,number>={},byBoss:Record<string,Set<string>>={};
 for(const seed of SEEDS){
  const turns=turnsFor(seed),plan=raidPlan(seed);
  assert.deepEqual(turnsFor(seed),turns,'같은 씨앗이면 같은 차례');
  assert.equal(turns.length,BOSSES_PER_RAID);assert.ok(turns.every(t=>TURNS.includes(t)));
  assert.equal(turns[0],'swing',`seed ${seed}: 첫 보스는 왔다 갔다`);
  assert.ok(turns.includes('pair'),`seed ${seed}: 판마다 두 번씩인 보스가 하나는 있다`);
  // 판(raidPlan)의 보스에 자리대로 붙고, HP를 붙인 보스(bossesFor·bossStatus)에도 그대로 남는다.
  assert.deepEqual(plan.map(b=>b.turn),turns);assert.deepEqual(bossesFor(2,timing,seed).map(b=>b.turn),turns);
  assert.deepEqual(bossStatus(playing(seed)).bosses.map(b=>b.turn),turns);
  combos[turns.join()]=(combos[turns.join()]??0)+1;
  plan.forEach((b,i)=>{if(i>0)(byBoss[b.id]??=new Set()).add(b.turn!);});
 }
 // 뒤의 두 보스: (두 번씩, 왔다 갔다)·(왔다 갔다, 두 번씩)·(두 번씩, 두 번씩) 세 가지가 모두 넉넉히 나온다.
 assert.deepEqual(Object.keys(combos).sort(),['swing,pair,pair','swing,pair,swing','swing,swing,pair']);
 for(const n of Object.values(combos))assert.ok(n>SEEDS.length*0.18,JSON.stringify(combos));
 // 어느 보스든(여덟 모두) 두 가지 차례를 다 만난다: 차례는 보스 이름이 아니라 씨앗이 정한다.
 for(const b of BOSSES)assert.equal(byBoss[b.id].size,2,b.name);
 // 이웃한 씨앗끼리 같은 차례만 줄지어 나오지 않는다.
 let same=0;for(let seed=1;seed<SEEDS.length;seed++)if(turnsFor(seed).join()===turnsFor(seed+1).join())same++;
 assert.ok(same<SEEDS.length*0.5,`이웃한 씨앗이 같은 차례: ${same}`);
});

test('신호 차례: 왔다 갔다는 가 나 쉬기 가 나, 두 번씩은 가 가 쉬기 나 나. 세 번째 신호마다 쉬기는 그대로',()=>{
 const step=(turn:'swing'|'pair')=>Array.from({length:12},(_,i)=>i%3===2?'-':'가나'[turnStep(turn,i)%2]).join('');
 assert.equal(step('swing'),'가나-가나-가나-가나-');
 assert.equal(step('pair'),'가가-나나-가가-나나-');
 assert.equal(turnStep(undefined,4),turnStep('swing',4),'차례가 없으면 왔다 갔다');
 let pairs=0;
 for(const seed of SEEDS.slice(0,600))for(const seated of [false,true]){
  const plan=raidPlan(seed),name=(w:{move:string;seated:string})=>seated?w.seated:w.move;
  for(let b=0;b<plan.length;b++)for(const phase of ['play','climax'] as const){
   if(phase==='play'&&b>0)continue;
   const s=fighting(seed,b,phase),[first,second]=plan[b].weaks;
   const cues=Array.from({length:12},(_,index)=>bossRaid.cue(ctxOf({...s,cueIndex:index},{phase,index,seated})));
   const want=plan[b].turn==='pair'?[first,first,null,second,second,null,first,first,null,second,second,null]:[first,second,null,first,second,null,first,second,null,first,second,null];
   if(plan[b].turn==='pair')pairs++;
   cues.forEach((c,i)=>{
    const w=want[i];
    if(!w){assert.equal(c.scorable,false,`${seed} ${phase}:${i}`);assert.equal(c.tone,'rest');return;}
    assert.equal(c.text,`${name(w)}!`,`seed ${seed} 보스 ${b}(${plan[b].turn}) ${phase}:${i}`);assert.equal(c.move,name(w));assert.equal(c.pose,w.pose);assert.equal(c.say,seated?w.saySeated:w.say);
    assert.equal(c.seconds??timing.cueSeconds,weakCueSeconds(w,timing),'신호 길이는 그 신호의 동작을 따른다');
    assert.equal(weakAt(plan[b],i),w);
    // 두 번씩의 둘째 신호(바로 앞과 같은 동작)에만 '한 번 더!'가 붙는다: 큰 글자가 그대로여도 새 신호인 것이 화면만으로 보인다.
    assert.equal(c.kicker,plan[b].turn==='pair'&&i%3===1?AGAIN:undefined,`seed ${seed} 보스 ${b}(${plan[b].turn}) ${phase}:${i}`);
    assert.equal(c.kicker!==undefined,i>0&&cues[i-1].move===c.move);
    // '한 번 더!'는 아이콘 자리에 온다(둘을 함께 두지 않는다: 1280x720에서 신호 칸이 넘친다).
    assert.equal(c.icon,c.kicker?undefined:plan[b].emoji);
   });
  }
 }
 assert.equal(AGAIN,'한 번 더!');
 assert.ok(pairs>600,'두 번씩인 보스를 넉넉히 보았다');
});

test('쉬는 신호가 묻는다: 다음 약점을 말 대신 몸으로. 묻는 글은 답도, 차례 이름도 미리 말하지 않는다',()=>{
 assert.match(ASK_NEXT,/^다음 동작은 무엇일까요\? .*작게 흉내 내요$/);assert.match(ASK_NEXT,/말 대신/);
 const words=BOSSES.flatMap(b=>b.weaks.flatMap(w=>[w.move,w.seated].map(x=>x.replace(/ \d+(번|초)$/,''))));
 const poses=new Set(BOSSES.flatMap(b=>b.weaks.map(w=>w.pose)));
 const texts=new Set<string>();
 for(const seed of SEEDS.slice(0,300))for(const seated of [false,true])for(const phase of ['play','climax'] as const)for(let index=2;index<24;index+=3){
  const rests=[0,1,2].map(b=>bossRaid.cue(ctxOf({...fighting(seed,b,phase),cueIndex:index},{phase,index,seated})));
  const c=rests[0];
  // 어느 보스와 싸우든, 그 보스의 차례가 무엇이든 쉬는 신호는 글자 하나 다르지 않다(쉬는 신호만 보고는 차례를 알 수 없다).
  assert.deepEqual(rests[1],c);assert.deepEqual(rests[2],c);
  assert.equal(c.scorable,false);assert.equal(c.tone,'rest');assert.equal(c.seconds,undefined);assert.equal(c.move,undefined);assert.equal(c.reveal,undefined);
  // 방패 자세로 버티는 쉬는 신호는 몸으로 흉내 내라고 하지 않고(두 가지를 한꺼번에 시키지 않게) 속으로 고르게 한다.
  assert.ok(c.sub===ASK_NEXT||/^3초 버텨요\. 다음 동작은 무엇일지 속으로 골라요$/.test(c.sub!),c.sub);assert.match(c.say??'',/다음 동작(을 작게 흉내 내요|은 속으로 골라요)\.$/);assert.equal(c.listen,true);
  const all=`${c.text} ${c.sub} ${c.say} ${c.kicker??''}`;
  for(const w of words)assert.ok(!all.includes(w),`쉬는 신호에 동작 이름 '${w}'이 없다: ${all}`);
  for(const n of Object.values(TURN_NAME))assert.ok(!all.includes(n),`쉬는 신호에 차례 이름 '${n}'이 없다`);
  assert.doesNotMatch(all,/첫째|둘째|같은 동작|다른 동작|아까|방금|바뀌/);
  assert.ok(!poses.has(c.pose!),`쉬는 신호의 그림(${c.pose})은 약점 동작의 그림이 아니다`);
  // 답은 바로 다음 신호에서 드러난다: 그 보스의 약점 둘 가운데 하나.
  for(let b=0;b<3;b++){
   const next=bossRaid.cue(ctxOf({...fighting(seed,b,phase),cueIndex:index+1},{phase,index:index+1,seated})),plan=raidPlan(seed)[b];
   assert.notEqual(next.scorable,false);assert.equal(next.pose,weakAt(plan,index+1).pose);assert.ok(plan.weaks.includes(weakAt(plan,index+1)));
  }
  texts.add(`${c.text}|${c.sub}`);
 }
 // 쉬는 신호는 지금처럼 두 가지(숨 고르기·방패 자세)이고, 화면 글은 한 줄에 드는 길이다(가장 긴 안내 줄보다 짧다).
 assert.equal(texts.size,2);
 const longest='🟢 끈적 슬라임 물리침! 🐉 번개 드래곤 등장 · 이 동작을 마저 해요 · 총공격! 공격 2배'.length;
 for(const t of texts)assert.ok(t.split('|')[1].length<=44&&t.split('|')[1].length<longest,t);
 // 쉬는 신호 하나에 하나씩 묻는다: 본게임(150초)에 대여섯 번쯤.
 assert.ok(Math.floor(timing.play/timing.cueSeconds/3)>=5);
});

test('맞히지 못해도 잃는 것이 없다: 물음은 점수·보스의 힘·단추와 이어져 있지 않다',()=>{
 for(const seed of SEEDS.slice(0,50)){
  // 쉬는 신호가 지나가도 점수·피해·모은 힘은 그대로다.
  let s=reduce(reduce(createFunState({teams:2,timing,seed}),{type:'next'}),{type:'next'});
  while(s.phase!=='play')s=reduce(s,{type:'tick',ms:500});
  s=reduce(s,{type:'score',team:0,delta:1});
  const hooks:FunHooks={cueSeconds:x=>bossRaid.cue(ctxOf(x)).seconds};
  while(s.cueIndex<2)s=reduce(s,{type:'tick',ms:500},hooks);
  const before={scores:[...s.scores],dmg:bossDamage(s),combo:s.combo};
  while(s.cueIndex<3)s=reduce(s,{type:'tick',ms:500},hooks);
  assert.deepEqual({scores:[...s.scores],dmg:bossDamage(s),combo:s.combo},before,`seed ${seed}`);
 }
 // 선생님 단추는 그대로: 보스전 부품의 단추는 '한 방 공격' 하나뿐이고, 맞힘·틀림을 적는 단추가 없다.
 const mod=readFileSync('src/presentation/components/minigames/signature/modules/sig-boss-raid.tsx','utf8');
 assert.equal(mod.match(/label:/g)?.length,1);assert.doesNotMatch(mod,/맞힌|맞혔|틀린|틀렸|\.turn|turnsFor|sig-boss-hidden|ASK_NEXT/);
 // 고정 글 어디에도 벌점·탈락이 없다.
 const fixed=[bossRaid.oneLine,...bossRaid.rules,bossRaid.scoringHint,...bossRaid.demo.map(f=>f.caption),...bossRaid.teachingTips,...bossRaid.safetyTips,ASK_NEXT].join(' ');
 assert.doesNotMatch(fixed,/벌점|탈락|감점|빠져요|나가요|사고가 준다|운동량|체력이 는다|심의|성취기준 완전|연구가 증명/);
 // 선생님 안내에는 두 가지 차례와 '못 맞혀도 괜찮아요'가 있다. 아이들이 보는 규칙·시범 글에는 차례 이름이 없다.
 const tip=bossRaid.teachingTips.find(x=>x.includes(TURN_NAME.swing))!;
 assert.ok(tip.includes(TURN_NAME.pair)&&/못 맞혀도 괜찮아요/.test(tip)&&/말 대신 몸으로/.test(tip),tip);
 const kids=[bossRaid.oneLine,...bossRaid.rules,...bossRaid.demo.map(f=>f.caption)].join(' ');
 for(const n of Object.values(TURN_NAME))assert.ok(!kids.includes(n),n);
});

test('연습 판·시범 글이 본게임과 어긋나지 않는다: 연습은 첫 보스의 첫 두 신호와 같고, 쉬는 신호에서 같은 것을 묻는다',()=>{
 for(const seed of SEEDS.slice(0,400))for(const seated of [false,true]){
  const s=playing(seed),t={...s,phase:'tutorial'} as FunState;
  const practice=(index:number)=>bossRaid.cue(ctxOf(t,{phase:'tutorial',index,seated})),play=(index:number)=>bossRaid.cue(ctxOf(s,{index,seated}));
  // 연습: 가 → 쉬기(물음) → 나 → 쉬기 → 가. 본게임 첫 보스(왔다 갔다)의 0번·1번 신호와 동작·그림·말·길이가 같다.
  for(const [p,m] of [[0,0],[2,1],[4,0]] as const){
   const a=practice(p),b=play(m);
   assert.equal(a.text,`지금 ${b.text}`);assert.equal(a.move,b.move);assert.equal(a.pose,b.pose);assert.equal(a.say,b.say);assert.equal(a.seconds,b.seconds,`seed ${seed} 연습 ${p}`);
  }
  for(const index of [1,3]){const r=practice(index);assert.equal(r.scorable,false);assert.equal(r.tone,'rest');assert.equal(r.sub,ASK_NEXT);assert.match(r.say??'',/다음 동작을 작게 흉내 내요\.$/);}
 }
 // 시범 글도 쉬는 신호에 할 일을 같은 말로 알린다.
 assert.ok(bossRaid.demo.some(f=>/쉬는 신호/.test(f.caption)&&/다음 동작을 작게 흉내 내요/.test(f.caption)));
});

test('판 규칙(둘째 판부터 붙는 약속)과 묻는 글이 부딪히지 않는다',()=>{
 const twists=twistsOf('sig-boss-raid');assert.ok(twists.length>=4);
 const rests=new Set<string>();
 for(let index=2;index<30;index+=3){const c=bossRaid.cue(ctxOf({...playing(7),cueIndex:index},{index}));rests.add(`${c.sub} ${c.say}`);}
 const tutorial=bossRaid.cue(ctxOf({...playing(7),phase:'tutorial'} as FunState,{phase:'tutorial',index:1}));rests.add(`${tutorial.sub} ${tutorial.say}`);
 for(const r of rests){
  // '함께 세기'(소리 내어 세요)가 있으므로 입을 다물라고 하지 않고, '속으로 세기'(말 없이)가 있으므로 답을 말하라고도 하지 않는다.
  assert.doesNotMatch(r,/말 없이|말없이|조용|입을 다물|쉿/);assert.doesNotMatch(r,/말해|외쳐|소리 내|대답해/);
  // 세기·박자·크기를 정하는 규칙과 겹치는 말이 없다.
  assert.doesNotMatch(r,/세요|세어|박자|크게 크게|또박또박/);
 }
 for(const t of twists)assert.doesNotMatch(t.line,/약점|미리|다음/,t.line);
});

test('같은 (단계, 신호 번호, 씨앗)이면 같은 신호: 새로고침·이어 하기·리모컨',()=>{
 for(const seed of SEEDS.slice(0,200))for(const teams of [1,3]){
  const hp=bossesFor(teams,timing,seed);
  const s:FunState={...playing(seed,teams),cueIndex:7,cueHits:{'play:0':hp[0].hp,'play:3':hp[1].hp}};
  const back=JSON.parse(JSON.stringify(s)) as FunState;
  for(const seated of [false,true])for(const phase of ['tutorial','play','climax'] as const)for(let index=0;index<=7;index++){
   const a=cueOf(bossRaid,s,seated,{phase,index});
   assert.deepEqual(cueOf(bossRaid,back,seated,{phase,index}),a);assert.deepEqual(cueOf(bossRaid,s,seated,{phase,index}),a);
  }
  // 지난 신호는 그때 싸우던 보스의 차례로 다시 그린다.
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:1}).move,weakAt(hp[1],1).move);
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:4}).move,weakAt(hp[2],4).move);
  assert.equal(cueOf(bossRaid,s,false).move,weakAt(hp[2],7).move);
  // 보스가 바뀐 바로 다음 신호는 앞 신호와 동작이 다르므로(다른 보스의 약점) '한 번 더!'가 없다.
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:1}).kicker,undefined);assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:4}).kicker,undefined);
  assert.equal(cueOf(bossRaid,s,false).kicker,hp[2].turn==='pair'?AGAIN:undefined);
 }
 // 리모컨은 TV가 만든 신호 글을 그대로 받는다(차례를 따로 계산하지 않는다).
 assert.doesNotMatch(readFileSync('src/presentation/FunRemotePage.tsx','utf8'),/turnsFor|turnStep|sig-boss-hidden/);
});

test('승률 기준 유지: 숨은 차례가 무엇이든 이길 확률 0.74 이상, 마지막 승부까지 갈 확률 0.97 이상',()=>{
 assert.equal(WIN_TARGET,0.74);
 const seen=new Map<string,number>();
 for(let seed=1;seed<=30000&&seen.size<77;seed++){const k=patternOf(raidPlan(seed));if(!seen.has(k))seen.set(k,seed);}
 assert.equal(seen.size,77,'신호 길이 묶음 37가지를 차례까지 나눈 77가지를 모두 본다');
 for(const [pattern,seed] of seen)for(const teams of [1,2,3,4]){
  const hp=bossesFor(teams,timing,seed),odds=raidOdds(teams,timing,hp);
  assert.ok(odds.win>=WIN_TARGET&&odds.win<=WIN_TARGET+0.1,`${pattern}, ${teams}팀: 이길 확률 ${odds.win.toFixed(3)}`);
  assert.ok(odds.climax>=0.97,`${pattern}, ${teams}팀: 마지막 승부까지 갈 확률 ${odds.climax.toFixed(3)}`);
  assert.equal(bossTotalHp({teams,timing,seed}),hp.reduce((n,b)=>n+b.hp,0));
 }
 // 두 약점의 길이가 같은 보스만 있는 판은 차례가 달라도 HP가 같다(차례는 그런 판의 피해 속도를 바꾸지 않는다).
 const flat=[...seen].filter(([k])=>!k.includes('=')),same=new Map<string,string>();
 for(let seed=1;seed<=3000;seed++){
  const plan=raidPlan(seed);if(plan.some(b=>weakCueSeconds(b.weaks[0],timing)!==weakCueSeconds(b.weaks[1],timing)))continue;
  const hps=bossesFor(2,timing,seed).map(b=>b.hp).join('/');assert.equal(same.get('all')??hps,hps);same.set('all',hps);same.set(plan.map(b=>b.turn).join(),hps);
 }
 assert.equal(same.size,4,'세 가지 차례 묶음을 모두 보았다');assert.ok(flat.length>0);
});

test('확률 계산은 숨은 차례대로 나오는 실제 판과 맞는다: 길이가 다른 약점이 두 번씩 나오는 판을 엔진으로 돌려 견준다',()=>{
 // 둘째 보스가 '두 번씩'이고 12초·6초 신호를 가진 판, 셋째 보스가 그런 판.
 const mixedPair=(at:number)=>SEEDS.find(seed=>{const b=raidPlan(seed)[at];return b.turn==='pair'&&b.weaks.some(w=>weakCueSeconds(w,timing)===12)&&b.weaks.some(w=>weakCueSeconds(w,timing)===6);})!;
 for(const [seed,teams] of [[mixedPair(1),2],[mixedPair(2),3]] as const){
  const odds=raidOdds(teams,timing,bossesFor(teams,timing,seed)),N=600;let wins=0,climax=0;
  for(let k=0;k<N;k++){const r=playRound(teams,seed,seededRandom(seed*31+k));if(r.win)wins++;if(r.reached)climax++;}
  assert.ok(Math.abs(wins/N-odds.win)<0.06,`seed ${seed}, ${teams}팀: 돌려 본 ${(wins/N).toFixed(3)} ↔ 센 값 ${odds.win.toFixed(3)}`);
  assert.ok(Math.abs(climax/N-odds.climax)<0.03,`seed ${seed}, ${teams}팀: 마지막 승부 ${(climax/N).toFixed(3)} ↔ ${odds.climax.toFixed(3)}`);
 }
});

/** 실제 엔진으로 한 판(깜짝 이벤트 없음): 팀마다 공격 신호 하나에 70%로 성공하고 힘이 꽉 차면 한 방 공격을 쓴다(scripts/r181-boss와 같은 방식). */
function playRound(teams:number,seed:number,rnd:()=>number):{win:boolean;reached:boolean}{
 const hooks:FunHooks={cueSeconds:s=>s.phase==='tutorial'||s.phase==='play'||s.phase==='climax'?bossRaid.cue(ctxOf(s)).seconds:undefined};
 let s=reduce(reduce(createFunState({teams,timing,seed,surprises:{play:[],climax:[]}}),{type:'next'}),{type:'next'});
 let last='',reached=false;
 while(s.phase!=='result'){
  if(s.phase==='climax')reached=true;
  const key=`${s.phase}:${s.cueIndex}`;
  if(key!==last){last=key;
   if(bossRaid.cue(ctxOf(s)).scorable!==false)for(let t=0;t<teams;t++)if(rnd()<0.7)s=reduce(s,{type:'score',team:t,delta:1});
   if(comboFull(s))s=reduce(s,{type:'special'});
  }
  if(bossStatus(s).done)return {win:true,reached};
  s=reduce(s,{type:'tick',ms:500},hooks);
 }
 return {win:false,reached};
}
