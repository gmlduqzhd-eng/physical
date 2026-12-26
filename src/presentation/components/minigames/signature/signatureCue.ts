import type {SignatureCue,SignatureCueContext,SignatureGameDef} from '../../../../domain/signatureGames';
import {frozen,reversed,stateBeforeCue,type FunState} from '../../../../domain/funLoop';
import type {SignatureModule} from './moduleTypes';

/** 지금(또는 at으로 지정한) 신호를 만든다. 얼음 동안 지금 신호는 '얼음!'. */
export function cueOf(game:SignatureGameDef,s:FunState,seated:boolean,at?:{phase:'tutorial'|'play'|'climax';index:number}):SignatureCue{
 const phase=at?.phase??(s.phase==='tutorial'||s.phase==='play'||s.phase==='climax'?s.phase:'tutorial');
 // 지난 신호를 다시 그릴 때(결과의 MVP 동작)는 그 신호가 나오기 전 상태로 만든다(보스전: 그때 싸우던 보스).
 const state=at?stateBeforeCue(s,at):s;
 const ctx:SignatureCueContext={phase,index:at?.index??s.cueIndex,seed:s.seed,reversed:at?false:reversed(s),frozen:at?false:frozen(s),seated,teams:s.teams,state};
 if(!at&&frozen(s))return {text:'🧊 얼음!',sub:'3초 동안 그대로 멈춰요',tone:'calm',pose:'freeze',say:''};// '모두 얼음!'은 깜짝 이벤트 말로 한 번만 한다.
 return game.cue(ctx);
}

/** 지금 신호가 답을 늦게 보여 주는 신호인지(엔진이 답을 열 때를 정한다). 얼음 동안에도 밑에 있는 신호로 답한다: 얼음이 풀린 뒤에 답이 꼭 나오게. */
export const hidesAnswer=(game:SignatureGameDef,s:FunState,seated:boolean)=>(s.phase==='tutorial'||s.phase==='play'||s.phase==='climax')&&!!cueOf(game,frozen(s)?{...s,event:null}:s,seated).reveal;
/**
 * 화면·말·리모컨에 내보낼 신호. 답이 열리기 전에는 답(reveal)과 동작 이름(move)을 아예 빼고, 열린 뒤에는 답으로 바꾼다.
 * 그래서 이 값을 쓰는 곳은 어디서도 답을 미리 알 수 없다.
 */
export function screenCue(cue:SignatureCue,answered:boolean):SignatureCue{
 const {reveal,...rest}=cue;
 if(!reveal)return cue;
 if(answered)return {...rest,...reveal,answered:true};
 delete rest.move;return rest;
}
/** 새 판의 씨앗. '한 판 더'에서는 앞 판과 같은 차례(카드 순서)가 나오지 않게 다시 뽑는다. */
export function roundSeed(game:Pick<SignatureGameDef,'orderKey'>,last?:number|null,random:()=>number=Math.random):number{
 const pick=()=>Math.floor(random()*1e9);let seed=pick();
 if(game.orderKey&&typeof last==='number')for(let i=0;i<20&&game.orderKey(seed)===game.orderKey(last);i++)seed=pick();
 return seed;
}

/**
 * 게임마다 실제로 쓰는 단축키만 안내한다(빙고는 점수판 ±가 없고, 필살기가 없는 놀이는 S가 없다).
 * scores: 점수판이 있는지. 꺼져 있으면 점수에 쓰는 키(1~4·A·G)를 안내하지 않는다.
 */
export function shortcutHelp(game:SignatureGameDef,mod:SignatureModule,scores=true):string{
 const parts=['스페이스·발표용 리모컨 다음','P 일시정지'];
 if(scores&&mod.scoreButtons!==false){
  parts.push(mod.teamKeysLabel??'1~4 팀 +1 (Shift −1)');
  parts.push(`A ${mod.scoreAllLabel??'모든 팀 +1'}`);
 }
 const golden=[...(game.surprises?.play??['golden']),...(game.surprises?.climax??['golden'])].includes('golden');
 if(scores&&golden)parts.push('G 황금 신호');
 if(mod.special)parts.push('S 한 방 공격');
 return parts.join(' · ');
}
