import {COMBO_MAX,COMBO_PER_POINT,seededRandom,stateBeforeCue,type FunState,type FunTiming} from '../funLoop.js';
import {withParticle} from '../koreanParticle.js';
import {defineSignatureGame,nativeNum,pickCue} from './define.js';
import {AGAIN,ASK_NEXT,turnStep,turnsFor,type Turn} from './sig-boss-hidden.js';
import type {Pose,SignatureCue,SignatureCueContext} from './types.js';

/**
 * 우리 반 보스전: 팀이 약점 동작을 해낼 때마다 선생님이 그 팀의 '공격' 버튼을 누르고, 보스 HP가 줄어든다.
 * 보스 셋을 차례로 물리치면 승리. 센서는 쓰지 않는다(선생님 판정). 보스 원정·체력 미션의 재미를 한 판으로 모았다.
 * 여덟 보스 가운데 나오는 셋과 그 순서, 보스마다 쓰는 약점 둘은 판의 seed로 정한다(raidPlan): 두 번째 판이 첫 판과 같지 않게.
 */
/** 약점 동작 하나: 서서·앉아서 하는 동작, 자세 그림, 동작을 부르는 말. 'N초' 동작은 서서·앉아서 같은 초여야 한다(신호 길이가 같게). */
export interface Weak {move:string;seated:string;pose:Pose;say:string;saySeated:string}
/** turn: 이 판에서 약점 둘이 나오는 숨은 차례(sig-boss-hidden). 없으면 왔다 갔다. */
export interface BossKind {id:string;name:string;emoji:string;weaks:readonly Weak[];turn?:Turn}
/** 한 판의 보스: 나온 자리에 맞춘 HP와 이 판에 고른 약점 둘(숨은 차례대로 나온다). */
export interface Boss extends BossKind {hp:number}
export const BOSSES:readonly BossKind[]=[
 {id:'slime',name:'끈적 슬라임',emoji:'🟢',weaks:[
  {move:'팔 벌려 높이 뛰기 5번',seated:'두 팔 위로 쭉 뻗기 5번',pose:'jump',say:'팔 벌려 높이 뛰기, 다섯 번!',saySeated:'두 팔을 위로 쭉 뻗어요, 다섯 번!'},
  {move:'손뼉 치며 콩콩 뛰기 10번',seated:'손뼉 크게 치기 10번',pose:'clap',say:'손뼉 치며 콩콩 뛰어요, 열 번!',saySeated:'손뼉을 크게 쳐요, 열 번!'},
  {move:'두 팔 크게 돌리기 5번',seated:'두 팔 크게 돌리기 5번',pose:'armsSide',say:'두 팔을 크게 돌려요, 다섯 번!',saySeated:'두 팔을 크게 돌려요, 다섯 번!'},
 ]},
 {id:'golem',name:'바위 골렘',emoji:'🪨',weaks:[
  {move:'무릎 굽혔다 펴기 5번',seated:'발 구르기 10번',pose:'squat',say:'무릎 굽혔다 펴기, 다섯 번!',saySeated:'발 구르기, 열 번!'},
  {move:'한 발로 서기 5초',seated:'한 발 들고 버티기 5초',pose:'oneLeg',say:'한 발로 서요, 5초!',saySeated:'한 발을 들고 버텨요, 5초!'},
  {move:'주먹 앞으로 지르기 10번',seated:'주먹 앞으로 지르기 10번',pose:'punch',say:'주먹을 앞으로 질러요, 열 번!',saySeated:'주먹을 앞으로 질러요, 열 번!'},
 ]},
 {id:'dragon',name:'번개 드래곤',emoji:'🐉',weaks:[
  {move:'제자리 빠르게 달리기 10초',seated:'앉아서 팔 빠르게 흔들기 10초',pose:'run',say:'제자리에서 빠르게 달려요, 10초!',saySeated:'앉아서 팔을 빠르게 흔들어요, 10초!'},
  {move:'한 팔씩 위로 쭉 뻗기 10번',seated:'한 팔씩 위로 쭉 뻗기 10번',pose:'wave',say:'한 팔씩 위로 쭉 뻗어요, 열 번!',saySeated:'한 팔씩 위로 쭉 뻗어요, 열 번!'},
  {move:'두 팔 들고 까치발 서기 5번',seated:'두 팔 들고 발끝 들기 5번',pose:'armsUp',say:'두 팔을 들고 까치발로 서요, 다섯 번!',saySeated:'두 팔을 들고 발끝을 들어요, 다섯 번!'},
 ]},
 // round 194: 새 보스 다섯. 'N초' 동작은 넣지 않는다: 신호 길이가 늘어난 보스는 골렘·드래곤뿐이라 이길 확률 계산이 전과 같은 범위에 든다.
 {id:'mushroom',name:'통통 버섯',emoji:'🍄',weaks:[
  {move:'제자리에서 통통 뛰기 10번',seated:'발끝으로 바닥 톡톡 치기 10번',pose:'jump',say:'제자리에서 통통 뛰어요, 열 번!',saySeated:'발끝으로 바닥을 톡톡 쳐요, 열 번!'},
  {move:'어깨 으쓱 올리기 10번',seated:'어깨 으쓱 올리기 10번',pose:'armsDown',say:'어깨를 으쓱 올려요, 열 번!',saySeated:'어깨를 으쓱 올려요, 열 번!'},
  {move:'무릎 번갈아 올리기 10번',seated:'무릎 번갈아 들기 10번',pose:'run',say:'무릎을 번갈아 올려요, 열 번!',saySeated:'무릎을 번갈아 들어요, 열 번!'},
 ]},
 {id:'octopus',name:'먹물 문어',emoji:'🐙',weaks:[
  {move:'두 팔로 물결 만들기 10번',seated:'두 팔로 물결 만들기 10번',pose:'wave',say:'두 팔로 물결을 만들어요, 열 번!',saySeated:'두 팔로 물결을 만들어요, 열 번!'},
  {move:'옆으로 한 걸음씩 오가기 5번',seated:'몸을 옆으로 기울이기 5번',pose:'stepRight',say:'옆으로 한 걸음씩 오가요, 다섯 번!',saySeated:'몸을 옆으로 기울여요, 다섯 번!'},
  {move:'두 손바닥 앞으로 밀기 10번',seated:'두 손바닥 앞으로 밀기 10번',pose:'punch',say:'두 손바닥을 앞으로 밀어요, 열 번!',saySeated:'두 손바닥을 앞으로 밀어요, 열 번!'},
 ]},
 {id:'snowman',name:'꽁꽁 눈사람',emoji:'⛄',weaks:[
  {move:'두 팔로 나를 안았다 펴기 5번',seated:'두 팔로 나를 안았다 펴기 5번',pose:'armsSide',say:'두 팔로 나를 안았다 펴요, 다섯 번!',saySeated:'두 팔로 나를 안았다 펴요, 다섯 번!'},
  {move:'발뒤꿈치 들었다 내리기 10번',seated:'발뒤꿈치 들었다 내리기 10번',pose:'armsDown',say:'발뒤꿈치를 들었다 내려요, 열 번!',saySeated:'발뒤꿈치를 들었다 내려요, 열 번!'},
  {move:'제자리에서 씩씩하게 걷기 10번',seated:'씩씩하게 발 구르기 10번',pose:'run',say:'제자리에서 씩씩하게 걸어요, 열 번!',saySeated:'씩씩하게 발을 굴러요, 열 번!'},
 ]},
 {id:'robot',name:'삐걱 로봇',emoji:'🤖',weaks:[
  {move:'로봇처럼 두 팔 접었다 펴기 10번',seated:'로봇처럼 두 팔 접었다 펴기 10번',pose:'armsSide',say:'로봇처럼 두 팔을 접었다 펴요, 열 번!',saySeated:'로봇처럼 두 팔을 접었다 펴요, 열 번!'},
  {move:'무릎 짚고 반쯤 앉기 5번',seated:'두 손으로 무릎 두드리기 10번',pose:'squat',say:'무릎을 짚고 반쯤 앉아요, 다섯 번!',saySeated:'두 손으로 무릎을 두드려요, 열 번!'},
  {move:'두 팔 번갈아 들기 10번',seated:'두 팔 번갈아 들기 10번',pose:'wave',say:'두 팔을 번갈아 들어요, 열 번!',saySeated:'두 팔을 번갈아 들어요, 열 번!'},
 ]},
 {id:'ghost',name:'졸린 유령',emoji:'👻',weaks:[
  {move:'머리 위로 손뼉 치기 10번',seated:'머리 위로 손뼉 치기 10번',pose:'clap',say:'머리 위로 손뼉을 쳐요, 열 번!',saySeated:'머리 위로 손뼉을 쳐요, 열 번!'},
  {move:'기지개 켜며 쭉 늘어나기 5번',seated:'기지개 켜며 쭉 늘어나기 5번',pose:'armsUp',say:'기지개를 켜며 쭉 늘어나요, 다섯 번!',saySeated:'기지개를 켜며 쭉 늘어나요, 다섯 번!'},
  {move:'앞뒤로 한 걸음씩 오가기 5번',seated:'몸을 앞뒤로 흔들기 5번',pose:'stepLeft',say:'앞뒤로 한 걸음씩 오가요, 다섯 번!',saySeated:'몸을 앞뒤로 흔들어요, 다섯 번!'},
 ]},
];
/** 한 판에 나오는 보스 수. */
export const BOSSES_PER_RAID=3;
/** 자리(첫째·둘째·셋째 보스)에 붙는 HP 비율. 어느 보스가 먼저 나와도 첫 보스가 가장 약하다. */
export const HP_RATIO:readonly number[]=[10,14,18];
/** 기본(2팀) HP 합. 실제 HP는 팀 수·시간·그 판의 약점에 맞춰 bossesFor()가 정한다. */
export const BOSS_TOTAL_HP=HP_RATIO.reduce((n,v)=>n+v,0);
/**
 * 이 판에 나올 보스 셋과 순서, 보스마다 고른 약점 둘. 같은 seed면 늘 같다(리모컨·새로고침·이어 하기에도 같은 판).
 * 보스마다 약점 셋 가운데 하나를 빼고, 남은 둘의 앞뒤도 seed로 정한다.
 */
export function raidPlan(seed:number):BossKind[]{
 const rnd=seededRandom(seed*7919+17);
 const order=BOSSES.map((_,k)=>k),turns=turnsFor(seed,BOSSES_PER_RAID);
 for(let k=order.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[order[k],order[j]]=[order[j],order[k]];}
 return order.slice(0,BOSSES_PER_RAID).map((k,at)=>{
  const b=BOSSES[k],skip=Math.floor(rnd()*b.weaks.length),weaks=b.weaks.filter((_,i)=>i!==skip);
  if(rnd()<0.5)weaks.reverse();
  return {...b,weaks,turn:turns[at]};
 });
}
/**
 * 그 신호에 낼 약점: 고른 둘을 그 보스의 숨은 차례대로 낸다.
 * 왔다 갔다: 첫째 → 둘째 → 쉬기 → 첫째 → 둘째 → 쉬기. 두 번씩: 첫째 → 첫째 → 쉬기 → 둘째 → 둘째 → 쉬기.
 * 신호 번호만으로 정하므로 지난 신호를 다시 그려도 같은 동작이다. 신호 길이가 차례를 따르므로 HP 계산(expectedDamage·raidOdds)도 이 함수를 쓴다.
 */
export const weakAt=(boss:Pick<BossKind,'weaks'|'turn'>,index:number):Weak=>boss.weaks[turnStep(boss.turn,index)%boss.weaks.length];
export const SPECIAL_DAMAGE=5,CLIMAX_MULTIPLIER=2;
/** 이름 뒤 '이/가'(받침이 있으면 '이'). */
const subj=(name:string)=>{const c=name.charCodeAt(name.length-1)-0xac00;return c>=0&&c<11172&&c%28!==0?'이':'가';};
/** 한 팀이 한 신호에 약점 동작을 해낼 것으로 보는 비율. */
const EXPECTED_HIT_RATE=0.7;
/** 동작 이름에 적힌 초('10초')를 읽는다. 없으면 undefined. */
export const secondsIn=(move:string):number|undefined=>{const m=/(\d+)초/.exec(move);return m?Number(m[1]):undefined;};
/** 약점 동작 신호의 길이(초): '10초' 동작은 동작 시간 + 준비 2초, 나머지는 게임 기본 간격. */
export const weakCueSeconds=(weak:Pick<Weak,'move'>,timing:Pick<FunTiming,'cueSeconds'>)=>{const sec=secondsIn(weak.move);return sec?sec+2:timing.cueSeconds;};
/**
 * 기대 피해를 신호 하나하나 따라가며 센다(신호 길이가 약점마다 다르므로: '10초 달리기'는 12초, '5초 서기'는 7초).
 * 팀마다 공격 신호 하나에 EXPECTED_HIT_RATE만큼 공격하고, 콤보가 차면 필살기를 쓴다고 본다(본게임).
 * 세 번째 신호마다 쉬는 신호. 남은 시간이 4초보다 짧은 신호는 세지 않는다(엔진도 단계 끝에는 새 신호를 내지 않는다).
 * play = 본게임 피해(필살기 포함), total = 마지막 승부(2배)까지 더한 피해.
 */
export function expectedDamage(teams:number,timing:FunTiming,bosses:readonly Pick<Boss,'hp'|'weaks'|'turn'>[]):{play:number;total:number}{
 const t=Math.max(1,teams);
 let dmg=0,combo=0,play=0;
 const bossAt=(d:number)=>{let left=d;for(let i=0;i<bosses.length;i++){if(left<bosses[i].hp)return bosses[i];left-=bosses[i].hp;}return bosses[bosses.length-1];};
 for(const phase of ['play','climax'] as const){
  const length=timing[phase];
  for(let at=0,index=0;at<length;index++){
   const rest=index%3===2;
   const len=rest?timing.cueSeconds:weakCueSeconds(weakAt(bossAt(dmg),index),timing);
   if(!rest&&length-at>=4){
    const hits=t*EXPECTED_HIT_RATE;
    dmg+=hits*(phase==='climax'?CLIMAX_MULTIPLIER:1);
    if(phase==='play'){combo+=hits*COMBO_PER_POINT;while(combo>=COMBO_MAX){combo-=COMBO_MAX;dmg+=SPECIAL_DAMAGE;}}
   }
   at+=len;
  }
  if(phase==='play')play=dmg;
 }
 return {play,total:dmg};
}
const splitHp=(plan:readonly BossKind[],target:number):Boss[]=>{
 let used=0;
 return plan.map((b,i)=>{
  const hp=i===plan.length-1?target-used:Math.max(2,Math.round(target*HP_RATIO[i]/BOSS_TOTAL_HP));
  used+=hp;return {...b,hp};
 });
};
/**
 * 어림(expectedDamage)이 아니라 확률을 그대로 센다: 팀마다 공격 신호 하나에 EXPECTED_HIT_RATE로 성공하고 힘이 꽉 차면 바로 한 방 공격을 쓸 때,
 * win = 마지막 승부가 끝나기 전에 보스를 모두 물리칠 확률, climax = 본게임 안에 끝나지 않아 마지막 승부까지 갈 확률.
 * 신호 길이가 그때 싸우는 보스의 약점을 따르므로, 신호마다 (흐른 시간·준 피해·모은 힘)이 될 수 있는 경우를 모두 따라간다. 깜짝 이벤트는 넣지 않았다.
 */
export function raidOdds(teams:number,timing:FunTiming,bosses:readonly Pick<Boss,'hp'|'weaks'|'turn'>[]):{win:number;climax:number}{
 const t=Math.max(1,teams),total=bosses.reduce((n,b)=>n+b.hp,0),full=Math.ceil(COMBO_MAX/COMBO_PER_POINT);
 // 한 신호에 t팀 가운데 h팀이 해낼 확률.
 const chance=Array.from({length:t+1},(_,h)=>{let c=1;for(let i=0;i<h;i++)c=c*(t-i)/(i+1);return c*EXPECTED_HIT_RATE**h*(1-EXPECTED_HIT_RATE)**(t-h);});
 const bossAt=(d:number)=>{let left=d;for(const b of bosses){if(left<b.hp)return b;left-=b.hp;}return bosses[bosses.length-1];};
 const code=(at:number,dmg:number,combo:number)=>(at*1024+dmg)*16+combo;
 const add=(m:Map<number,number>,k:number,p:number)=>m.set(k,(m.get(k)??0)+p);
 let win=0,climax=0,layer=new Map<number,number>([[code(0,0,0),1]]);
 for(const phase of ['play','climax'] as const){
  const length=timing[phase],mult=phase==='climax'?CLIMAX_MULTIPLIER:1,ended=new Map<number,number>();
  for(let index=0;layer.size;index++){
   const next=new Map<number,number>(),rest=index%3===2;
   for(const [c,p] of layer){
    const combo=c%16,dmg=Math.floor(c/16)%1024,at=Math.floor(c/16384);
    const len=rest?timing.cueSeconds:weakCueSeconds(weakAt(bossAt(dmg),index),timing);
    for(let h=0;h<=t;h++){
     const hit=!rest&&length-at>=4;
     let d=dmg+(hit?h*mult:0),k=combo+(hit?h:0);
     if(k>=full){k=0;d+=SPECIAL_DAMAGE;}
     const q=hit?p*chance[h]:p;
     if(d>=total)win+=q;else add(at+len>=length?ended:next,code(at+len>=length?0:at+len,d,k),q);
     if(!hit)break;
    }
   }
   layer=next;
  }
  if(phase==='play')for(const p of ended.values())climax+=p;
  layer=ended;
 }
 return {win,climax};
}
/** 보스 HP를 정할 때 지키는 이길 확률(raidOdds). */
export const WIN_TARGET=0.74;
const hpCache=new Map<string,number>();
/**
 * 팀 수·시간에 맞춘 보스 HP. 나온 차례대로 10:14:18로 나눈다(첫 보스가 가장 약하다).
 * 먼저 기대 피해로 어림한다: 본게임 기대 피해의 1.3배(마지막 승부가 거의 늘 나오게), 마지막 승부까지 더한 기대 피해의 0.97배 이하.
 * 그런데 긴 신호('10초'·'5초' 동작)가 어느 자리의 보스에 걸리느냐에 따라 피해 속도가 판마다 달라 어림만으로는 판마다 쉽고 어려움이 벌어진다.
 * 그래서 그 판의 순서·약점(raidPlan)으로 이길 확률을 세어(raidOdds), WIN_TARGET 아래로 내려가지 않는 가장 큰 HP로 맞춘다.
 * 어떤 순서·약점이 나와도 실제 판(엔진·깜짝 이벤트 포함) 시뮬레이션에서 팀마다 신호당 70% 성공일 때 이기는 판·마지막 승부까지 가는 판의
 * 비율이 같은 범위에 든다(scripts/sig-round4·r181-boss 테스트. 순서별로 재면 이기는 판 81~88%, 마지막 승부까지 가는 판 97~100%).
 */
export function bossesFor(teams:number,timing:FunTiming,seed:number):Boss[]{
 const plan=raidPlan(seed),min=plan.length*2;
 // 화면이 그릴 때마다 부르므로 한 번만 센다. HP 합은 팀 수·시간과 자리마다의 신호 길이로만 정해진다.
 // 두 약점의 길이가 다른 보스는 숨은 차례에 따라 긴 신호가 놓이는 자리가 달라지므로 차례도 함께 본다.
 const lens=(b:BossKind)=>{const l=b.weaks.map(w=>weakCueSeconds(w,timing));return `${l.join()}${b.turn==='pair'&&new Set(l).size>1?'=':''}`;};
 const key=`${teams}|${timing.play}|${timing.climax}|${timing.cueSeconds}|${plan.map(lens).join('/')}`;
 let target=hpCache.get(key);
 if(target===undefined){
  const {play,total}=expectedDamage(teams,timing,splitHp(plan,BOSS_TOTAL_HP));
  const win=(hp:number)=>raidOdds(teams,timing,splitHp(plan,hp)).win;
  target=Math.max(min,Math.min(Math.floor(total*0.97),Math.ceil(play*1.3)));
  for(let k=0;k<60&&target>min&&win(target)<WIN_TARGET;k++)target--;
  for(let k=0;k<60&&win(target+1)>=WIN_TARGET;k++)target++;
  hpCache.set(key,target);
 }
 return splitHp(plan,target);
}
export const bossTotalHp=(s:Pick<FunState,'teams'|'timing'|'seed'>)=>bossesFor(s.teams,s.timing,s.seed).reduce((n,b)=>n+b.hp,0);
// 쉬는 신호의 큰 글자는 공격 신호(열 자 남짓)와 같은 크기로 그린다: 짧다고 가장 크게 그리면 낮은 화면(1280x720)에서 묻는 줄이 신호 칸 밖으로 밀린다.
const REST_SIZE='공격 신호와 같은 크기';
// 쉬는 신호는 숨은 차례를 묻는 틈이다: 다음 약점을 몸으로 미리 보여 주고, 답은 다음 신호에서 본다. 동작 이름은 적지 않는다.
const REST:readonly {text:string;sub:string;say:string}[]=[
 {text:'숨 고르기',sub:ASK_NEXT,say:'숨을 크게 쉬어요. 다음 동작을 작게 흉내 내요.'},
 {text:'방패 자세!',sub:'3초 버텨요. 다음 동작은 무엇일지 속으로 골라요',say:'방패 자세로 3초 버텨요! 다음 동작은 속으로 골라요.'},
];

/** 지금까지 보스에게 준 피해. 본게임 점수 1 = 1, 마지막 승부(총공격)는 2배, 필살기는 5. */
export function bossDamage(s:FunState):number{
 let dmg=0;
 for(const [key,v] of Object.entries(s.cueHits))dmg+=v*(key.startsWith('climax:')?CLIMAX_MULTIPLIER:1);
 return dmg+s.specials*SPECIAL_DAMAGE;
}
/** 지금 싸우는 보스와 남은 HP. 다 물리쳤으면 boss는 마지막 보스, defeated=3. bosses는 이 판에 나오는 차례. */
export function bossStatus(s:FunState):{boss:Boss;index:number;hpLeft:number;defeated:number;done:boolean;bosses:readonly Boss[]}{
 const bosses=bossesFor(s.teams,s.timing,s.seed);
 let left=bossDamage(s);
 for(let i=0;i<bosses.length;i++){
  if(left<bosses[i].hp)return {boss:bosses[i],index:i,hpLeft:bosses[i].hp-left,defeated:i,done:false,bosses};
  left-=bosses[i].hp;
 }
 const last=bosses.length-1;
 return {boss:bosses[last],index:last,hpLeft:0,defeated:bosses.length,done:true,bosses};
}

export function bossRaidCue(ctx:SignatureCueContext):SignatureCue{
 // 신호 내용은 그 신호가 시작될 때 싸우던 보스로 정한다(신호 도중에 보스를 쓰러뜨려도 6초 신호에 '10초 달리기'가 끼지 않는다).
 const {boss,index:bossIndex}=bossStatus(ctx.phase==='tutorial'?ctx.state:stateBeforeCue(ctx.state,{phase:ctx.phase,index:ctx.index}));
 if(ctx.phase==='tutorial'){
  // 허수아비 연습은 이 판 본게임의 첫 신호(첫 보스의 첫 약점)로 시작해 첫 보스의 차례(왔다 갔다)대로 한다: 쉬는 신호의 물음도 미리 해 본다.
  const first=raidPlan(ctx.state.seed)[0].weaks[Math.floor(ctx.index/2)%2],weak=ctx.seated?first.seated:first.move;
  return ctx.index%2===0
   ?{text:`지금 ${weak}!`,sub:'🎯 허수아비로 연습해요. 해낸 팀은 공격 버튼을 눌러요(연습 점수는 본게임에서 0부터)',icon:'🎯',move:weak,pose:first.pose,say:ctx.seated?first.saySeated:first.say,
     // 'N초' 동작은 연습에서도 그 시간을 다 채운다(본게임 신호와 같은 길이).
     ...(secondsIn(first.move)?{seconds:weakCueSeconds(first,ctx.state.timing)}:{})}
   :{text:'숨 고르기',sub:ASK_NEXT,icon:'🌬️',tone:'rest',pose:'stand',scorable:false,say:'숨을 고르고 다음 동작을 작게 흉내 내요.',listen:true,sizeAs:REST_SIZE};
 }
 // 세 번째 신호마다 쉬는 신호: 계속 뛰지 않게. 쉬는 신호는 늘 읽는다(손뼉만 나면 '또 뛰기'로 듣는다).
 if(ctx.index%3===2){const r=pickCue(REST,ctx);return {text:r.text,sub:r.sub,say:r.say,icon:'🛡️',tone:'rest',pose:'armsFront',scorable:false,listen:true,sizeAs:REST_SIZE};}
 const w=weakAt(boss,ctx.index),weak=ctx.seated?w.seated:w.move;
 const climax=ctx.phase==='climax';
 // 신호 도중에 보스를 쓰러뜨렸으면 동작은 그대로 두고(마저 하게), 안내 줄과 아이콘은 지금 보스로 바꾼다
 // (보스 칸은 이미 다음 보스인데 '끈적 슬라임이 싫어하는 동작'이 남아 있지 않게).
 const now=bossStatus(ctx.state);
 const changed=now.done||now.index!==bossIndex;
 const sub=!changed?`${boss.emoji} ${boss.name}${subj(boss.name)} 싫어하는 동작이에요`
  :now.done?'🎉 보스를 모두 물리쳤어요! 이 동작을 마저 해요'
  :`${boss.emoji} ${boss.name} 물리침! ${now.boss.emoji} ${now.boss.name} 등장 · 이 동작을 마저 해요`;
 // 두 번씩: 바로 앞 신호와 같은 동작이면 큰 글자가 그대로라 새 신호인지 알 수 없다(소리를 꺼 둔 교실). 그 신호에만 '한 번 더!'를 붙인다.
 // 그 줄은 아이콘 자리에 둔다: 둘 다 두면 낮은 화면(1280x720)에서 신호 칸이 넘친다.
 const again=ctx.index%3===1&&weakAt(bossStatus(stateBeforeCue(ctx.state,{phase:ctx.phase,index:ctx.index-1})).boss,ctx.index-1)===w;
 return {
  text:`${weak}!`,say:ctx.seated?w.saySeated:w.say,...(again?{kicker:AGAIN}:{}),
  sub:`${sub}${climax?' · 총공격! 공격 2배':''}`,
  icon:again?undefined:changed?(now.done?'🎉':now.boss.emoji):boss.emoji,tone:climax?'gold':undefined,move:weak,pose:w.pose,
  // '10초' 동작은 신호를 그만큼 길게 보여 준다(동작 10초 + 준비 2초). HP 계산(weakCueSeconds)과 같은 길이다.
  ...(secondsIn(w.move)?{seconds:weakCueSeconds(w,ctx.state.timing)}:{}),
 };
}

export const bossRaid=defineSignatureGame({
 id:'sig-boss-raid',ready:true,
 name:'우리 반 보스전',emoji:'🐉',
 oneLine:'보스가 싫어하는 동작을 해내면 공격 성공! 반 전체가 힘을 모아 보스 셋을 물리쳐요.',
 rules:['보스 셋과 약한 동작이 판마다 달라요. 화면에 나온 동작을 팀이 함께 해내요.','해낸 팀은 선생님이 공격 버튼을 눌러 보스의 힘을 줄여요. 이어서 성공해 힘이 꽉 모이면 한 방 공격!','보스 셋을 모두 물리치거나 시간이 끝나면 결과 발표!'],
 concept:'숨이 차도 계속 움직이는 힘',
 reflection:'숨이 가장 차오른 동작은 무엇이었나요? 쉬는 신호 때 몸은 어떻게 느껴졌나요?',
 nextChallenge:'다음에는 쉬는 신호 없이 보스 하나를 더 빨리 물리쳐 봐요.',
 scoringHint:'보스가 싫어하는 동작을 해낸 팀마다 공격 +1 · 쉬는 신호 때는 누르지 않아요',
 scoreLabel:'공격',
 seatedNote:'보스가 싫어하는 동작을 앉아서 하는 동작(팔 뻗기·발 구르기·손뼉 치기)으로 바꿔요.',
 demo:[
  {pose:'stand',caption:'보스가 나타났어요!'},{pose:'jump',caption:'보스가 싫어하는 동작을 따라 해요. 판마다 달라요'},
  {pose:'armsUp',caption:'팀이 해내면 공격 성공 → 보스의 힘이 줄어요'},{pose:'armsFront',caption:'쉬는 신호에는 숨을 고르며 다음 동작을 작게 흉내 내요'},
  {pose:'punch',caption:'이어서 성공해 힘이 꽉 모이면 한 방 공격!'},
 ],
 timing:{demo:12,tutorial:24,play:150,climax:45,cueSeconds:6},
 teamsDefault:2,teamsMin:1,
 mergedFrom:['expedition-boss','fitness','jump','squat'],
 cue:bossRaidCue,
 // '한 판 더'에서는 첫 보스가 앞 판과 달라야 한다(첫 보스가 다르면 순서도, 연습 동작도 다르다).
 orderKey:seed=>raidPlan(seed)[0].id,
 isComplete:s=>bossStatus(s).done,
 resultHeadline:s=>{const st=bossStatus(s);return st.done?'보스 셋을 모두 물리쳤어요! 🎉':`보스 ${st.defeated}마리를 물리쳤어요 · ${st.boss.name} 힘 ${st.hpLeft} 남음`;},
 resultSay:s=>{const st=bossStatus(s);return st.done?'보스 셋을 모두 물리쳤어요! 정말 대단해요!'
  :st.defeated?`보스 ${st.defeated===1?'한 마리를':`${nativeNum(st.defeated)} 마리나`} 물리쳤어요! ${withParticle(st.boss.name,'은는')} 다음에 잡아요.`
  :bossDamage(s)>0?'보스의 힘을 많이 줄였어요! 다음엔 꼭 물리쳐 봐요.':'함께 움직였어요! 보스는 다음에 다시 만나요.';},
 milestone:s=>bossStatus(s).defeated,
 domain:'운동',subCategory:'체력 대표 게임',
 achievement:{code:'[4체01-02]',title:'내 힘에 맞는 체력 운동',desc:'화면의 체력 운동을 내 힘에 맞게 하며 반 전체가 힘을 모은다.'},
 spaces:['교실','체육관','다목적실','운동장'],minutes:6,players:{min:4,max:30},intensity:'높음',
 safetyTips:['뛰거나 팔을 크게 쓰는 동작 전에 친구와 간격을 넓혀요.','숨이 너무 차면 쉬는 신호처럼 방패 자세로 쉬어도 돼요.'],
 teachingTips:['쉬는 신호 때는 공격 버튼을 누르지 말고 숨 고르기를 함께 해 주세요.','팀이 하나면 반 전체가 한 팀으로 보스와 겨뤄요.',
  // 숨은 차례는 선생님만 알게 여기에 적는다(아이들 화면에는 차례 이름이 없다).
  '약점 둘은 보스마다 왔다 갔다 나오거나 두 번씩 나와요. 쉬는 신호에 다음 약점을 말 대신 몸으로 미리 보여 주게 해 주세요. 못 맞혀도 괜찮아요.'],
});
