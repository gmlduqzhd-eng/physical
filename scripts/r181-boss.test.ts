// round 181: 우리 반 보스전 — 보스 순서와 약점 동작을 판(seed)마다 섞는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {comboFull,createFunState,reduce,seededRandom,stateBeforeCue,type FunHooks,type FunState} from '../src/domain/funLoop';
import {BOSSES,BOSSES_PER_RAID,BOSS_TOTAL_HP,HP_RATIO,WIN_TARGET,bossDamage,bossRaid,bossStatus,bossTotalHp,bossesFor,raidOdds,raidPlan,secondsIn,weakAt,weakCueSeconds,type Boss} from '../src/domain/signature/sig-boss-raid';
import {POSES,type SignatureCueContext} from '../src/domain/signature/types';
import {cueOf,roundSeed} from '../src/presentation/components/minigames/signature/signatureCue';
import {speechText} from '../src/application/speechAnnouncer';

const timing=bossRaid.timing;
const read=(path:string)=>readFileSync(path,'utf8');
const ctxOf=(s:FunState,over:Partial<SignatureCueContext>={}):SignatureCueContext=>({phase:s.phase as 'play',index:s.cueIndex,seed:s.seed,reversed:false,frozen:false,seated:false,teams:s.teams,state:s,...over});
const playing=(seed:number,teams=2)=>({...createFunState({teams,timing,seed,skipDemo:true}),phase:'play'}) as FunState;
/** 그 판의 순서와 고른 약점의 이름: 'slime:02 dragon:10 golem:21'. */
const comboOf=(seed:number)=>raidPlan(seed).map(b=>`${b.id}:${b.weaks.map(w=>BOSSES.find(x=>x.id===b.id)!.weaks.indexOf(w)).join('')}`).join(' ');
/** 나올 수 있는 모든 순서·약점 조합과 그 조합이 나오는 seed들. */
const COMBOS=new Map<string,number[]>();
for(let seed=1;seed<=30000;seed++){const k=comboOf(seed);COMBOS.set(k,[...(COMBOS.get(k)??[]),seed]);}
const ALL_SEEDS=[...COMBOS.values()].map(s=>s[0]);

test('약점 동작: 보스마다 셋, 서서·앉아서 하는 동작과 자세 그림과 읽어 줄 말을 모두 갖춘다',()=>{
 // round 194: 보스는 여덟, 한 판에는 셋.
 assert.equal(BOSSES.length,8);assert.equal(BOSSES_PER_RAID,3);assert.equal(HP_RATIO.length,BOSSES_PER_RAID);
 const moves=new Set<string>();
 for(const b of BOSSES){
  assert.ok(b.weaks.length>=3,`${b.name}: 약점 셋 이상`);
  assert.ok(new Set(b.weaks.map(w=>w.pose)).size===b.weaks.length,`${b.name}: 약점마다 자세 그림이 다르다`);
  for(const w of b.weaks){
   for(const text of [w.move,w.seated,w.say,w.saySeated])assert.ok(text.trim().length>=4,`${b.name}: ${JSON.stringify(w)}`);
   assert.ok(POSES.includes(w.pose),`${w.move}: 기존 자세 그림 ${w.pose}`);
   assert.ok(!moves.has(w.move),`${w.move}: 보스끼리 같은 동작이 없다`);moves.add(w.move);
   // 동작 이름은 횟수나 초로 끝난다(무엇을 얼마나 할지 한눈에).
   for(const text of [w.move,w.seated])assert.match(text,/ \d+(번|초)$/,text);
   // 앉아서 하는 동작에는 뛰기·달리기·굽혔다 펴기·서기·걸음이 없다.
   assert.doesNotMatch(`${w.seated} ${w.saySeated}`,/뛰|달리|달려|굽혔|서기|서요|걸음|까치발/,w.seated);
   // 'N초' 동작은 서서·앉아서 같은 초다(앉아서 해도 신호 길이가 같다).
   assert.equal(secondsIn(w.seated),secondsIn(w.move),`${w.move} / ${w.seated}`);
   // 읽어 줄 말: 이름표처럼 읽지 않고('…기!', '5번!'), 한 문장이 길지 않다.
   for(const say of [w.say,w.saySeated]){
    assert.doesNotMatch(say,/기!|[:·→]|\d+\s*(번!|명|개)|\p{Extended_Pictographic}/u,say);
    assert.match(say,/, ((다섯|열) 번|\d+초)!$/,say);
    assert.ok(say.length<=34&&speechText(say).length>0,say);
   }
   // 말과 화면 글의 횟수·초가 같다.
   const count=/(\d+)(번|초)$/.exec(w.move)!,seatedCount=/(\d+)(번|초)$/.exec(w.seated)!;
   const spoken=(n:string,unit:string)=>unit==='초'?`${n}초!`:`${({5:'다섯',10:'열'} as Record<string,string>)[n]} 번!`;
   assert.ok(w.say.endsWith(spoken(count[1],count[2])),`${w.move} ↔ ${w.say}`);
   assert.ok(w.saySeated.endsWith(spoken(seatedCount[1],seatedCount[2])),`${w.seated} ↔ ${w.saySeated}`);
  }
 }
});

test('판마다 seed로 보스 순서와 약점 둘을 고른다: 모든 순서·조합이 나오고, 같은 seed면 늘 같다',()=>{
 const orders:Record<string,number>={},firsts:Record<string,number>={};
 for(let seed=1;seed<=30000;seed++){
  const plan=raidPlan(seed);
  if(seed<=3000)assert.deepEqual(raidPlan(seed),plan,'같은 seed면 같은 판');
  assert.equal(new Set(plan.map(b=>b.id)).size,BOSSES_PER_RAID,'서로 다른 보스 셋');assert.ok(plan.every(b=>BOSSES.some(x=>x.id===b.id)));
  for(const b of plan){
   const all=BOSSES.find(x=>x.id===b.id)!.weaks;
   assert.equal(b.weaks.length,2);assert.notEqual(b.weaks[0],b.weaks[1]);
   assert.ok(b.weaks.every(w=>all.includes(w)),'그 보스의 약점 가운데서 고른다');
  }
  const order=plan.map(b=>b.id).join();orders[order]=(orders[order]??0)+1;firsts[plan[0].id]=(firsts[plan[0].id]??0)+1;
 }
 assert.equal(Object.keys(orders).length,8*7*6,'여덟 가운데 셋을 차례 있게 고르는 336가지가 모두 나온다');
 for(const n of Object.values(orders))assert.ok(n>45&&n<135,JSON.stringify(orders));
 assert.equal(Object.keys(firsts).length,8);for(const n of Object.values(firsts))assert.ok(n>3500&&n<4000,JSON.stringify(firsts));
 // 나올 수 있는 판은 순서 336 × 보스마다 (셋에서 둘을 차례 있게 고르기 6)³ = 72576가지다. 3만 판이면 두 판이 같은 일이 드물다.
 assert.ok(COMBOS.size>24000,`${COMBOS.size}`);
 // 가까운 seed끼리도 판이 다르다(1씩 느는 seed에 같은 판이 줄지어 나오지 않는다).
 let same=0;for(let seed=1;seed<3000;seed++)if(comboOf(seed)===comboOf(seed+1))same++;
 assert.ok(same<20,`이웃한 seed가 같은 판: ${same}`);
});

test('한 판 더: 첫 보스가 앞 판과 다르다(그래서 순서도, 연습 동작도 다르다)',()=>{
 assert.equal(typeof bossRaid.orderKey,'function');
 for(let seed=1;seed<=200;seed++)assert.equal(bossRaid.orderKey!(seed),raidPlan(seed)[0].id);
 for(let k=0;k<300;k++){
  const last=Math.floor(seededRandom(k+1)()*1e9),rnd=seededRandom(k*7+3),next=roundSeed(bossRaid,last,rnd);
  assert.notEqual(raidPlan(next)[0].id,raidPlan(last)[0].id,`${last} → ${next}`);
  assert.notEqual(raidPlan(next).map(b=>b.id).join(),raidPlan(last).map(b=>b.id).join());
  // 연습 판의 허수아비 동작도 앞 판과 다르다.
  const practice=(seed:number)=>bossRaid.cue(ctxOf({...createFunState({teams:2,timing,seed,skipDemo:true})},{phase:'tutorial',index:0})).move;
  assert.notEqual(practice(next),practice(last));
 }
 // 같은 첫 보스만 거듭 뽑혀도 다른 것이 나올 때까지 다시 뽑는다.
 const sameFirst=ALL_SEEDS.filter(s=>raidPlan(s)[0].id===raidPlan(ALL_SEEDS[0])[0].id).slice(0,5),other=ALL_SEEDS.find(s=>raidPlan(s)[0].id!==raidPlan(ALL_SEEDS[0])[0].id)!;
 const queue=[...sameFirst,other];let i=0;
 assert.equal(roundSeed(bossRaid,ALL_SEEDS[0],()=>(queue[Math.min(i++,queue.length-1)]+.5)/1e9),other);
 // 첫 판(앞 판이 없음)은 한 번만 뽑는다.
 let calls=0;roundSeed(bossRaid,null,()=>{calls++;return .5;});assert.equal(calls,1);
});

test('신호: 연습 판은 그 판 본게임의 첫 동작, 본게임은 그 보스가 고른 두 약점을 그 보스의 숨은 차례대로(왔다 갔다·두 번씩), 세 번째마다 쉬기',()=>{
 for(const seed of ODDS_SEEDS)for(const seated of [false,true]){
  const plan=raidPlan(seed),s=playing(seed),name=(w:{move:string;seated:string})=>seated?w.seated:w.move;
  // 연습 판(허수아비)과 본게임 0번 신호는 같은 동작·같은 그림·같은 말이다.
  const practice=bossRaid.cue(ctxOf({...s,phase:'tutorial'},{phase:'tutorial',index:0,seated})),first=bossRaid.cue(ctxOf(s,{index:0,seated}));
  assert.equal(practice.text,`지금 ${name(plan[0].weaks[0])}!`);assert.equal(first.text,`${name(plan[0].weaks[0])}!`);
  assert.equal(practice.move,first.move);assert.equal(practice.pose,first.pose);assert.equal(practice.say,first.say);
  assert.equal(practice.seconds,first.seconds,'연습 판의 신호 길이는 본게임 첫 신호와 같다(초 동작은 그 시간을 채운다)');
  assert.equal(bossRaid.cue(ctxOf({...s,phase:'tutorial'},{phase:'tutorial',index:1,seated})).scorable,false);
  // 보스마다: 그 보스와 싸우는 동안 공격 신호는 왔다 갔다면 첫째 → 둘째 → 쉬기 → 첫째 → 둘째 → 쉬기, 두 번씩이면 첫째 → 첫째 → 쉬기 → 둘째 → 둘째 → 쉬기(round 182).
  assert.equal(plan[0].turn,'swing','첫 보스는 늘 왔다 갔다');
  const hp=bossesFor(2,timing,seed);
  for(let b=0;b<plan.length;b++)for(const phase of ['play','climax'] as const){
   // 본게임은 첫 보스로, 마지막 승부는 세 보스 모두로 본다(앞 보스들은 본게임에서 물리친 것으로 둔다: 이 단계의 모든 신호가 b번째 보스의 것).
   if(phase==='play'&&b>0)continue;
   const before=hp.slice(0,b).reduce((n,x)=>n+x.hp,0);
   const at=(index:number)=>bossRaid.cue(ctxOf({...s,phase,cueIndex:index,cueHits:before?{'play:0':before}:{}},{phase,index,seated}));
   const cues=Array.from({length:12},(_,i)=>at(i));
   cues.forEach((c,i)=>{
    if(i%3===2){assert.equal(c.scorable,false,`${seed} ${phase}:${i} 쉬는 신호`);assert.equal(c.tone,'rest');assert.equal(c.seconds,undefined);return;}
    const pair=plan[b].turn==='pair',w=plan[b].weaks[(pair?Math.floor(i/3):i-Math.floor(i/3))%2];
    assert.equal(c.text,`${name(w)}!`,`${seed} ${phase}:${i}`);assert.equal(c.move,name(w));assert.equal(c.pose,w.pose);assert.equal(c.say,seated?w.saySeated:w.say);
    assert.match(c.sub??'',new RegExp(`${plan[b].name}[이가] 싫어하는 동작이에요`));
    // round 182: 두 번씩의 둘째 신호는 아이콘 자리에 '한 번 더!' 줄이 온다(둘 다 두면 낮은 화면에서 넘친다). 그 밖의 공격 신호는 보스 아이콘.
    if(pair&&i%3===1){assert.equal(c.icon,undefined);assert.equal(c.kicker,'한 번 더!');}else{assert.equal(c.icon,plan[b].emoji);assert.equal(c.kicker,undefined);}
    // 신호 길이: 'N초' 동작은 N+2초, 나머지는 기본 간격(HP 계산과 같은 길이). 앉아서 해도 같다.
    const sec=secondsIn(w.move);
    assert.equal(c.seconds,sec?sec+2:undefined,`${w.move}`);assert.equal(c.seconds??timing.cueSeconds,weakCueSeconds(w,timing));
    assert.equal(weakAt(plan[b],i),w);
   });
   // 왔다 갔다: 한 보스와 싸우는 동안 같은 동작이 잇달아 나오지 않는다. 두 번씩: 쉬는 신호 사이의 둘은 같고, 쉬고 나면 바뀐다.
   const attacks=cues.filter(c=>c.scorable!==false).map(c=>c.move);
   assert.ok(plan[b].turn==='swing'||plan[b].turn==='pair');
   for(let i=1;i<attacks.length;i++){if(plan[b].turn==='pair'&&i%2===1)assert.equal(attacks[i],attacks[i-1]);else assert.notEqual(attacks[i],attacks[i-1]);}
   assert.equal(new Set(attacks).size,2);
  }
 }
});

test('같은 (단계, 신호 번호, seed, 상태)면 늘 같은 신호다: 새로고침·이어 하기·지난 신호 다시 그리기',()=>{
 for(const seed of ALL_SEEDS.slice(0,200))for(const teams of [1,3]){
  const hp=bossesFor(teams,timing,seed);
  // 0번 신호에서 첫 보스를 물리치고 3번 신호에서 둘째 보스를 물리친 판.
  const s:FunState={...playing(seed,teams),cueIndex:4,cueHits:{'play:0':hp[0].hp,'play:3':hp[1].hp}};
  const back=JSON.parse(JSON.stringify(s)) as FunState;
  for(const seated of [false,true])for(let index=0;index<=4;index++){
   const a=cueOf(bossRaid,s,seated,{phase:'play',index}),b=cueOf(bossRaid,back,seated,{phase:'play',index});
   assert.deepEqual(a,b);assert.deepEqual(cueOf(bossRaid,s,seated,{phase:'play',index}),a);
  }
  // 지난 신호는 그때 싸우던 보스의 약점으로 다시 그린다.
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:0}).move,weakAt(hp[0],0).move);
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:1}).move,weakAt(hp[1],1).move);
  assert.equal(cueOf(bossRaid,s,false,{phase:'play',index:3}).move,weakAt(hp[1],3).move);
  assert.equal(cueOf(bossRaid,s,false).move,weakAt(hp[2],4).move);
  assert.equal(bossStatus(stateBeforeCue(s,{phase:'play',index:3})).boss.id,hp[1].id);
 }
});

test('보스 칸·안내 줄·결과·축하가 모두 그 판의 순서를 쓴다',()=>{
 for(const seed of ALL_SEEDS.slice(0,300)){
  const plan=raidPlan(seed),s=playing(seed,2),hp=bossesFor(2,timing,seed);
  const st=bossStatus(s);
  assert.deepEqual(st.bosses.map(b=>b.id),plan.map(b=>b.id));assert.deepEqual(st.bosses,hp);assert.equal(st.boss.id,plan[0].id);
  assert.equal(bossTotalHp(s),hp.reduce((n,b)=>n+b.hp,0));
  assert.equal(bossRaid.milestone!(s),0);
  // 신호 도중 첫 보스를 물리치면: 동작은 그대로, 안내 줄과 아이콘은 이 판의 둘째 보스로.
  const before=bossRaid.cue(ctxOf(s,{index:0})),mid:FunState={...s,scores:[hp[0].hp,0],cueHits:{'play:0':hp[0].hp}},after=bossRaid.cue(ctxOf(mid,{index:0}));
  assert.equal(after.text,before.text);assert.equal(after.seconds,before.seconds);assert.equal(after.pose,before.pose);
  assert.equal(after.sub,`${plan[0].emoji} ${plan[0].name} 물리침! ${plan[1].emoji} ${plan[1].name} 등장 · 이 동작을 마저 해요`);assert.equal(after.icon,plan[1].emoji);
  assert.equal(bossStatus(mid).boss.id,plan[1].id);assert.equal(bossRaid.milestone!(mid),1);
  assert.equal(bossRaid.resultHeadline!(mid),`보스 1마리를 물리쳤어요 · ${plan[1].name} 힘 ${hp[1].hp} 남음`);
  assert.match(bossRaid.resultSay!(mid)!,new RegExp(`^보스 한 마리를 물리쳤어요! ${plan[1].name}[은는] 다음에 잡아요\\.$`));
  const two:FunState={...s,cueHits:{'play:0':hp[0].hp+hp[1].hp}};
  assert.equal(bossStatus(two).boss.id,plan[2].id);assert.equal(bossRaid.milestone!(two),2);
  assert.match(bossRaid.resultHeadline!(two)!,new RegExp(`보스 2마리를 물리쳤어요 · ${plan[2].name} 힘 ${hp[2].hp} 남음`));
  const all:FunState={...s,cueHits:{'play:0':bossTotalHp(s)}};
  assert.equal(bossRaid.isComplete!(all),true);assert.equal(bossRaid.milestone!(all),3);assert.equal(bossDamage(all),bossTotalHp(s));
  assert.match(bossRaid.cue(ctxOf(all,{index:0})).sub??'',/보스를 모두 물리쳤어요/);
 }
 // 화면의 보스 칸은 고정 목록(BOSSES)이 아니라 그 판의 순서(bossStatus().bosses)를 그린다.
 const mod=read('src/presentation/components/minigames/signature/modules/sig-boss-raid.tsx');
 assert.doesNotMatch(mod,/BOSSES/);assert.match(mod,/st\.bosses\.map\(/);assert.match(mod,/보스 \$\{st\.index\+1\}\/\$\{st\.bosses\.length\}/);
 // 리모컨은 TV가 만든 신호 글을 그대로 받는다(보스전의 순서를 따로 계산하지 않는다).
 assert.doesNotMatch(read('src/presentation/FunRemotePage.tsx'),/BOSSES|raidPlan|bossesFor/);
});

test('화면 글: 약점이 판마다 다르다는 것을 알리고, 고정된 동작 이름을 약속하지 않는다',()=>{
 assert.match(bossRaid.rules[0],/판마다 달라요/);
 const fixed=[bossRaid.oneLine,...bossRaid.rules,bossRaid.scoringHint,...bossRaid.demo.map(f=>f.caption),...bossRaid.teachingTips].join(' ');
 for(const b of BOSSES)for(const w of b.weaks)assert.ok(!fixed.includes(w.move.replace(/ \d+(번|초)$/,'')),`'${w.move}'을 고정 글에 적지 않는다`);
 assert.ok(bossRaid.demo.some(f=>/판마다 달라요/.test(f.caption)));
 // 앉아서 하기 안내에 적은 보기는 실제 앉은 동작에 있다.
 const seatedAll=BOSSES.flatMap(b=>b.weaks.map(w=>w.seated)).join(' ');
 for(const word of ['뻗기','발 구르기','손뼉 치기'])assert.ok(bossRaid.seatedNote.includes(word)&&seatedAll.replace(/크게 /g,'').includes(word),word);
 assert.doesNotMatch(`${fixed} ${bossRaid.seatedNote} ${bossRaid.safetyTips.join(' ')}`,/사고가 준다|운동량|체력이 는다|심의|성취기준 완전|연구가 증명/);
});

/**
 * HP가 같아야 하는 판의 이름: 자리마다의 신호 길이. 두 약점의 길이가 다른 보스가 '두 번씩'이면 '='를 붙인다
 * (round 182: 긴 신호가 놓이는 자리가 차례에 따라 달라져 피해 속도가 다르다. 길이가 같은 보스는 차례가 달라도 같은 이름).
 */
const patternOf=(bosses:readonly Pick<Boss,'weaks'|'turn'>[])=>bosses.map(b=>{const l=b.weaks.map(w=>weakCueSeconds(w,timing));return `${l.join()}${b.turn==='pair'&&new Set(l).size>1?'=':''}`;}).join('/');
/**
 * 승률을 볼 판: 신호 길이와 숨은 차례의 77가지가 하나도 빠지지 않게 가지마다 첫 판을 넣고, 앞의 1500판을 더한다.
 * (round 194: 보스가 여덟이 되어 나올 수 있는 판이 72576가지다. HP와 승률은 신호 길이와 차례로만 정해지므로 모두 볼 필요가 없다.)
 */
const PATTERNS=new Map<string,number>();
for(const seed of ALL_SEEDS){const k=patternOf(raidPlan(seed));if(!PATTERNS.has(k))PATTERNS.set(k,seed);}
const ODDS_SEEDS=[...new Set([...PATTERNS.values(),...ALL_SEEDS.slice(0,1500)])];
/** 신호 길이가 다른 보스(골렘·드래곤)가 어느 자리에 있는지로 판을 묶는다: '골렘 · ·'. */
const CLASSES=new Map<string,number[]>();
for(const seed of ALL_SEEDS){const k=raidPlan(seed).map(b=>b.id==='golem'?'골렘':b.id==='dragon'?'드래곤':'·').join(' ');CLASSES.set(k,[...(CLASSES.get(k)??[]),seed]);}

test('HP: 어떤 순서·약점이 나와도 자리대로 10:14:18(첫 보스가 가장 약함), 팀이 많을수록 크고, 이길 확률이 기준을 지킨다',()=>{
 assert.deepEqual([...HP_RATIO],[10,14,18]);assert.equal(BOSS_TOTAL_HP,42);
 const perPattern=new Map<string,string>();
 for(const seed of ODDS_SEEDS){
  const totals:number[]=[];
  for(const teams of [1,2,3,4]){
   const hp=bossesFor(teams,timing,seed),total=hp.reduce((n,b)=>n+b.hp,0);totals.push(total);
   assert.deepEqual(hp.map(b=>b.id),raidPlan(seed).map(b=>b.id),'HP는 나온 자리에 붙는다');
   assert.ok(hp[0].hp<hp[1].hp&&hp[1].hp<hp[2].hp,`seed ${seed}, ${teams}팀: ${hp.map(b=>b.hp).join('/')}`);
   hp.forEach((b,i)=>assert.ok(Math.abs(b.hp-total*HP_RATIO[i]/BOSS_TOTAL_HP)<=1,`seed ${seed}, ${teams}팀: ${hp.map(x=>x.hp).join('/')} ≈ 10:14:18`));
   assert.deepEqual(bossesFor(teams,timing,seed),hp,'같은 seed면 같은 HP');
   // 자리마다의 신호 길이(와 길이가 다른 보스의 차례)가 같으면 어느 보스가 그 자리에 오든 HP가 같다.
   const pattern=`${teams}|${patternOf(hp)}`,hps=hp.map(b=>b.hp).join('/');
   assert.equal(perPattern.get(pattern)??hps,hps);perPattern.set(pattern,hps);
  }
  assert.ok(totals[0]<totals[1]&&totals[1]<totals[2]&&totals[2]<totals[3],`seed ${seed}: ${totals.join(' < ')}`);
 }
 // 확률을 그대로 센 값(깜짝 이벤트 없음): 이길 확률은 기준(WIN_TARGET) 이상이고 그보다 HP가 1 크면 기준 아래다. 마지막 승부까지 갈 확률은 97% 이상.
 assert.equal(WIN_TARGET,0.74);
 for(const [pattern,hps] of perPattern){
  const teams=Number(pattern.split('|')[0]),seed=PATTERNS.get(pattern.split('|')[1])!;
  const hp=bossesFor(teams,timing,seed),odds=raidOdds(teams,timing,hp);
  assert.ok(odds.win>=WIN_TARGET&&odds.win<=WIN_TARGET+0.1,`${pattern} HP ${hps}: 이길 확률 ${odds.win.toFixed(3)}`);
  assert.ok(odds.climax>=0.97,`${pattern} HP ${hps}: 마지막 승부까지 갈 확률 ${odds.climax.toFixed(3)}`);
  // HP 합을 자리에 나누는 규칙(앞 자리는 비율대로 반올림, 마지막 자리가 나머지)을 여기서 따로 계산해 견준다.
  const split=(total:number):Boss[]=>{let used=0;return hp.map((b,i)=>{const part=i===hp.length-1?total-used:Math.max(2,Math.round(total*HP_RATIO[i]/BOSS_TOTAL_HP));used+=part;return {...b,hp:part};});};
  const total=hp.reduce((n,b)=>n+b.hp,0);
  assert.deepEqual(split(total),hp);
  assert.ok(raidOdds(teams,timing,split(total+1)).win<WIN_TARGET,`${pattern}: HP 합이 1 크면 기준 아래`);
 }
 // 신호 길이 묶음은 37가지 그대로다. 숨은 차례까지 나누면 77가지: 둘째·셋째 자리 가운데 길이가 다른 보스가 없으면 1, 하나면 2(두 번씩인지), 둘이면 3(적어도 하나는 두 번씩)가지.
 assert.equal(new Set([...perPattern.keys()].map(k=>k.replace(/=/g,''))).size,37*4);
 assert.equal(perPattern.size,77*4);
});

test('확률 계산(raidOdds)은 엔진과 같은 규칙을 센다: 깜짝 이벤트 없이 돌린 판의 비율과 맞는다',()=>{
 // 순서·약점이 다른 세 판을 팀 수를 바꿔 가며 600번씩 돌려 본다(표준오차 2%쯤).
 for(const [seed,teams] of [[ALL_SEEDS[0],1],[ALL_SEEDS[400],2],[ALL_SEEDS[900],4]] as const){
  const odds=raidOdds(teams,timing,bossesFor(teams,timing,seed)),N=600;let wins=0,climax=0;
  for(let k=0;k<N;k++){const r=playRound(teams,seed,seededRandom(seed*31+k),{play:[],climax:[]});if(r.win)wins++;if(r.reached)climax++;}
  assert.ok(Math.abs(wins/N-odds.win)<0.06,`seed ${seed}, ${teams}팀: 돌려 본 ${(wins/N).toFixed(3)} ↔ 센 값 ${odds.win.toFixed(3)}`);
  assert.ok(Math.abs(climax/N-odds.climax)<0.03,`seed ${seed}, ${teams}팀: 마지막 승부 ${(climax/N).toFixed(3)} ↔ ${odds.climax.toFixed(3)}`);
 }
});

/** 실제 엔진으로 한 판: 팀마다 공격 신호 하나에 70%로 성공하고 힘이 꽉 차면 한 방 공격을 쓴다(scripts/sig-round4와 같은 방식). */
function playRound(teams:number,seed:number,rnd:()=>number,surprises=bossRaid.surprises):{win:boolean;reached:boolean}{
 const hooks:FunHooks={cueSeconds:s=>s.phase==='tutorial'||s.phase==='play'||s.phase==='climax'?bossRaid.cue(ctxOf(s)).seconds:undefined};
 let s=reduce(reduce(createFunState({teams,timing,seed,surprises}),{type:'next'}),{type:'next'});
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

test('난이도: 어느 보스가 어느 자리에 나오든(13가지 자리 × 1~4팀) 70% 성공이면 대개 이기고 거의 늘 마지막 승부까지 간다',t=>{
 assert.equal(CLASSES.size,13,'둘 다 없음 1 + 골렘만 3 + 드래곤만 3 + 둘 다 6');
 for(const teams of [1,2,3,4])for(const [where,all] of CLASSES){
  const seeds=all.slice(0,240),N=seeds.length;assert.equal(N,240,where);
  let wins=0,climax=0;
  for(const seed of seeds){const r=playRound(teams,seed,seededRandom(seed*97));if(r.win)wins++;if(r.reached)climax++;}
  // scripts/sig-round4와 같은 범위: 대개 이기고(75% 이상, 99% 이하), 거의 늘 마지막 승부까지 간다(95% 이상).
  assert.ok(climax/N>=0.95,`${where}, ${teams}팀: 마지막 승부 ${climax}/${N}`);
  assert.ok(wins/N>=0.75&&wins/N<=0.99,`${where}, ${teams}팀: 이긴 판 ${wins}/${N}`);
  t.diagnostic(`${teams}팀 ${where}: 이긴 판 ${(wins/N*100).toFixed(1)}% · 마지막 승부 ${(climax/N*100).toFixed(1)}% (${N}판)`);
 }
});
