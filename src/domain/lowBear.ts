import {seededRandom} from './funLoop.js';
import {lowPlaySeconds,lowWatchSeconds,type BearState,type LowPlayDef,type LowStep} from './lowPlays.js';

/**
 * '자는 곰' 한 판: 곰이 자면(어두운 화면) 살금살금 걷고, 뒤척이면(조금 밝아짐) 더 조심하고, 깨면(환해짐) 얼음.
 * 언제 깰지는 씨앗으로 정해 선생님도 모른다. 아이를 빼는 규칙은 없다(움직였으면 숨 한 번 쉬고 다시 한다).
 */
/** 첫 판에 곰이 깨는 횟수. 둘째 판부터는 한 번 덜 깨고, 뒤척이기만 하고 다시 자는 속임이 BEAR_FAKES번 들어간다. */
export const BEAR_WAKES=7,BEAR_FAKES=2;
/** 자는 시간·뒤척이는 시간(초)의 범위와, 깨어 있는 시간(초). */
export const BEAR_SLEEP={min:6,max:14} as const,BEAR_STIR={min:2,max:4} as const,BEAR_AWAKE=5;
/** 다시 잠든 때부터 다음에 깰 때까지(초). 속임이 끼어도 이보다 오래 기다리지 않는다. */
export const BEAR_WAKE_GAP={min:BEAR_SLEEP.min+BEAR_STIR.min,max:30} as const;
/** 자는 시간이 바로 앞과 이만큼은 다르다(비슷한 길이가 이어지면 때를 알아챈다). */
export const BEAR_NAP_GAP=2;
/** 한 판이 놀이 자료의 길이(lowPlaySeconds)와 이만큼(초)까지만 다르다. */
export const BEAR_DRIFT=6;
/** 한 판에 하는 동작 수(가장 긴 판). 첫 판은 [잠·뒤척임·깸]이 BEAR_WAKES번, 둘째 판부터는 속임 [잠·뒤척임]이 더 있다. */
export const BEAR_RUN_MAX=Math.max(BEAR_WAKES*3,(BEAR_WAKES-1)*3+BEAR_FAKES*2);

const seconds=(run:readonly LowStep[])=>run.reduce((n,s)=>n+s.seconds+lowWatchSeconds(s),0);
/** round: 지금까지 끝낸 판 수. 0이면 뒤척인 다음에는 꼭 깨고, 1부터는 속임이 섞인다. 같은 씨앗·같은 판 수면 늘 같다. */
export function bearRun(play:LowPlayDef,seed:number,round=0):(LowStep&{at:number})[]{
 const own=play.steps.map((s,at)=>({...s,at})),of=(b:BearState)=>own.find(s=>s.bear===b)!,sleep=of('sleep'),stir=of('stir'),awake={...of('awake'),seconds:BEAR_AWAKE};
 const rnd=seededRandom(seed),within=(r:{min:number;max:number})=>r.min+Math.floor(rnd()*(r.max-r.min+1));
 const twist=round>0,wakes=twist?BEAR_WAKES-1:BEAR_WAKES,whole=lowPlaySeconds(play);
 for(;;){
  const fakes=new Set<number>();while(twist&&fakes.size<BEAR_FAKES)fakes.add(Math.floor(rnd()*wakes));
  const run:(LowStep&{at:number})[]=[];let last=-BEAR_NAP_GAP,fits=true;
  const nap=()=>{let n:number;do n=within(BEAR_SLEEP);while(Math.abs(n-last)<BEAR_NAP_GAP);return last=n;};
  for(let i=0;i<wakes;i++){
   let gap=0;
   for(let k=fakes.has(i)?2:1;k>0;k--){const s=nap(),t=within(BEAR_STIR);gap+=s+t;run.push({...sleep,seconds:s,...(run.length?{now:true}:{})},{...stir,seconds:t});}
   run.push(awake);fits&&=gap<=BEAR_WAKE_GAP.max;
  }
  if(fits&&Math.abs(seconds(run)-whole)<=BEAR_DRIFT)return run;
 }
}
