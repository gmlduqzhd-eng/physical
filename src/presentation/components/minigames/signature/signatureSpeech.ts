import type {FunPhase,FunState,SurpriseKind} from '../../../../domain/funLoop';
import {TEAM_NAMES,hasScores,resultSummary} from '../../../../domain/funLoop';
import type {SignatureCue,SignatureGameDef} from '../../../../domain/signatureGames';
import type {SayOptions,SpeechPrefs,SpeechStatus,SpeechTone} from '../../../../application/speechAnnouncer';
import {VOICE_LINES} from '../../../../application/voiceLines';

/**
 * 대표 게임의 말하기 순서를 정한다(React와 상관없는 순수 로직: 테스트에서 가짜 안내기로 검사한다).
 *
 * - 판 이름(연습 판·본게임·마지막 승부)은 VOICE_LINES 한 마디로 말하고, 첫 신호는 그 말이 끝난 뒤에 이어 말한다.
 * - 되풀이되는 신호는 처음만 읽고(cue), 듣고 반응하는 신호(listen)는 늘 읽는다. sayKey가 같은 안내는 한 판에 한 번만 한다.
 * - 마지막 5초에는 수만 세고, 신호가 바뀌면 손뼉 소리로만 알린다('눈 떠요'처럼 놓치면 안 되는 신호만 읽는다).
 * - 말하는 동안(busy)에는 엔진이 다음 신호를 잠깐 붙들어 둔다. 그래서 깜짝 이벤트 말도, 듣고 반응할 신호도 잘리지 않는다.
 * - 칭찬은 선생님이 점수를 확인한 바로 뒤에, 신호와 겹치지 않을 때만 가끔 한다.
 * 호루라기 같은 소리는 엔진(useFunEngine)이 먼저 내고, 안내기가 그 소리가 끝난 뒤에 말을 꺼낸다.
 */
/** 칭찬은 이 시간에 한 번까지만. */ export const PRAISE_GAP_MS=20_000;
/** 다음 신호까지 이만큼 남아 있을 때만 칭찬한다(신호를 덮지 않게). */ export const PRAISE_ROOM_MS=2500;
/** 수를 세는 동안(마지막 5초)에는 보통 신호를 읽지 않는다. */ export const COUNT_ONLY_SECONDS=5;
/** 마지막 승부가 이만큼 남으면 깜짝 이벤트 이름도 읽지 않는다(곧 수를 센다). */ export const EVENT_SAY_SECONDS=8;

/** 이 기기에서 지금 말이 나오는지(꺼 두었거나 한국어 목소리가 없으면 화면이 손뼉 소리로 대신 알린다). */
export const voiceReady=(prefs:Pick<SpeechPrefs,'on'>,status:SpeechStatus)=>prefs.on&&(status==='ok'||status==='unknown');

/** 신호의 이름. 이 이름이 바뀔 때만 말하거나 손뼉을 친다. */
export const cueSpeechKey=(phase:FunPhase,index:number,cue:Pick<SignatureCue,'text'|'say'|'sayKey'>)=>`${phase}:${cue.sayKey??`${index}:${cue.say??cue.text}`}`;

export interface SpeechSnapshot {
 phase:FunPhase;paused:boolean;
 /** 단계가 시작될 때 할 말을 놀이가 따로 정할 때(준비운동은 '이제 본게임!' 대신 '시작!'). */ line?:string;
 /** 지금 신호(시범·결과에서는 null). */ cue:{key:string;say:string;once:boolean;listen:boolean;rule:boolean;mustHear?:boolean}|null;
 frozen:boolean;tone:SpeechTone;
 event:{seq:number;kind:SurpriseKind;line:string;/** 이름 뒤에 이어 말할 규칙. */ rule?:string}|null;
 /** 지금 읽을 초(10·5·4·3·2·1). */ count:string|null;
 /** 마지막 10초이면 남은 초, 아니면 null. */ finalLeft:number|null;
 scores:readonly number[];
 /** 지금 신호가 바뀌기까지 남은 시간(ms). */ cueLeftMs:number;
 /** 이 놀이가 점수 뒤에 칭찬하는지. */ praise:boolean;
 /** 목표를 이뤘는지(보스를 모두 물리침). */ complete:boolean;
 /** 결과를 알리는 말하기 문장. */ result:string;
}
export interface SpeechPorts {
 say:(text:string,opts?:SayOptions)=>boolean;busy:()=>boolean;ready:()=>boolean;
 /** 말 대신 내는 손뼉 소리. */ change:()=>void;now?:()=>number;
}
const PHASE_LINE:Partial<Record<FunPhase,string>>={tutorial:VOICE_LINES.practice,play:VOICE_LINES.main,climax:VOICE_LINES.climax};
/** 준비운동으로만 하는 놀이는 본 판을 시작할 때 '이제 본게임!'이라고 하지 않는다: 바로 뒤에 할 수업의 본게임으로 들린다. */
export const ownPhaseLine=(game:Pick<SignatureGameDef,'warmupOnly'>,phase:FunPhase)=>game.warmupOnly&&phase==='play'?VOICE_LINES.go:undefined;

export interface SpeechDirector {
 update:(s:SpeechSnapshot)=>void;
 /** 말하는 중이거나 이어 할 말이 있으면 true. 엔진은 이동안 신호를 넘기지 않고 조금 기다린다. */ busy:()=>boolean;
}
export function createSpeechDirector(io:SpeechPorts):SpeechDirector{
 const now=io.now??(()=>Date.now());
 let phase:FunPhase|null=null,key='',eventSeq=0,count:string|null=null,scores:readonly number[]=[],wasPaused=false,wasFrozen=false,complete=false;
 let lastPraise=-Infinity,tenWaits=false;
 // 끊기면 안 되는 말(판 이름·깜짝 이벤트·칭찬·규칙)이 나오는 중인지. 뒤에 다른 말이 줄을 서도 정말 조용해질 때까지 지킨다.
 let keep=false;
 // 듣고 움직일 신호를 읽는 중: 끝날 때까지 수를 세지 않는다('다섯!'이 말허리를 자르지 않게. 화면의 큰 숫자는 그대로 나온다).
 let urgent=false;
 // 안내기에 줄 서 있는 말의 종류. 안내기는 한 마디만 줄을 세우므로, 이벤트 말이 줄 서 있으면 다음 말은 여기(later)서 기다린다.
 let slot:'line'|'cue'|null=null;
 let later:{text:string;opts:SayOptions;cue:boolean}[]=[];
 // 아직 다 말하지 못한 것: 멈춤이나 '얼음'에 끊기면 다시 말한다.
 let open:{once:string|null;event:boolean}={once:null,event:false};
 let lastPriority=false;
 const said=new Set<string>();
 const busy=()=>later.length>0||io.busy();
 const speak=(text:string,opts:SayOptions,keepIt=true)=>{
  const waits=!!opts.after&&io.busy(),ok=io.say(text,opts);
  if(ok){if(waits)slot='cue';else slot=null;keep=waits?keep||keepIt:keepIt;lastPriority=!!opts.priority;}
  return ok;
 };
 /** 하던 말을 끊지 않고 이어서 하는 신호 말. 새 신호가 오면 줄 서 있던 앞 신호를 대신한다. */
 const queueCue=(text:string,opts:SayOptions,keepIt:boolean)=>{
  later=later.filter(x=>!x.cue);
  if(later.length||slot==='line'&&io.busy()){if(!io.ready())return false;later.push({text,opts,cue:true});return true;}
  return speak(text,{...opts,after:true},keepIt);
 };
 return {busy,update(s){
  if(s.paused){
   // 새로고침 뒤 이어 하기: 이미 하던 판이므로 '이제 본게임!'을 다시 말하지 않는다.
   if(phase===null){phase=s.phase;scores=s.scores;}
   // 멈춘 순간 아직 읽는 중이었으면 다 듣지 못한 것이다: 다시 시작할 때 처음부터 말한다.
   if(!wasPaused){if(open.once)said.delete(open.once);if(open.event)eventSeq=0;}
   open={once:null,event:false};later=[];slot=null;keep=urgent=false;
   wasPaused=true;return;
  }
  if(!io.busy()){
   slot=null;keep=urgent=false;
   let n=later.shift();
   // 그사이 신호가 바뀌었으면 지난 신호는 말하지 않는다.
   if(n?.cue&&s.cue?.key!==key)n=undefined;
   if(n)speak(n.text,{...n.opts,after:false,priority:true});
   else open={once:null,event:false};
  }
  const resumed=wasPaused;wasPaused=false;
  const phaseStart=phase!==s.phase;phase=s.phase;
  if(phaseStart){later=[];tenWaits=false;}
  if(s.phase==='result'){
   if(!phaseStart)return;
   speak(VOICE_LINES.result,{priority:true,tone:'excited'});
   speak(s.result,{after:true,tone:s.tone});
   return;
  }
  const scored=!phaseStart&&s.scores.some((v,i)=>v>(scores[i]??0));scores=s.scores;
  if(s.complete){
   later=[];
   if(!complete)speak('해냈어요!',{priority:true,tone:'excited'});
   complete=true;return;
  }
  complete=false;
  const counting=s.finalLeft!==null&&s.finalLeft<=COUNT_ONLY_SECONDS;
  const line=phaseStart?s.line??PHASE_LINE[s.phase]:undefined;
  if(line)speak(line,{priority:true,tone:s.tone});
  if(s.count&&s.count!==count){
   if(counting){if(!urgent){later=[];speak(s.count,{priority:true,tone:'excited',noEarcon:true});}}
   else tenWaits=true;
  }
  count=s.count;
  // '10초 남았어요!'는 하던 말을 끊지 않는다. 1초 넘게 밀리면 틀린 말이 되므로 하지 않는다(화면과 째깍 소리가 알린다).
  if(tenWaits){
   if(s.finalLeft===null||s.finalLeft<9)tenWaits=false;
   else if(!busy()){tenWaits=false;speak(VOICE_LINES.ten,{priority:true,tone:'excited',noEarcon:true});}
  }
  const eventStart=!!s.event&&s.event.seq!==eventSeq;
  if(s.event)eventSeq=s.event.seq;
  // 수를 셀 때가 다 됐으면 이벤트 이름을 읽지 않는다(이벤트 소리와 큰 글씨가 알린다). '얼음'만은 바로 말한다.
  if(eventStart&&s.event){
   const e=s.event;
   if(e.kind==='freeze'){
    if(open.once)said.delete(open.once);
    later=[];speak(e.line,{priority:true,tone:'excited'});open.event=true;
   }else if(s.finalLeft===null||s.finalLeft>EVENT_SAY_SECONDS){
    const waits=io.busy();
    // 줄 서 있던 신호는 이벤트 말에 밀려난다: 이벤트 말 뒤에 다시 말한다.
    if(waits&&slot==='cue'){key='';if(open.once)said.delete(open.once);}
    if(speak(e.line,{priority:true,tone:'excited',after:waits})){
     open.event=true;if(waits)slot='line';
     if(e.rule){if(waits)later.push({text:e.rule,opts:{tone:s.tone},cue:false});else{speak(e.rule,{after:true,tone:s.tone});slot='line';}}
    }
   }
  }
  const thawed=wasFrozen&&!s.frozen;wasFrozen=s.frozen;
  const cue=s.cue;
  const changed=!!cue&&(cue.key!==key||resumed);
  if(scored&&s.praise&&s.phase!=='tutorial'&&s.finalLeft===null&&!phaseStart&&!eventStart&&!s.frozen&&now()-lastPraise>=PRAISE_GAP_MS&&!busy()
   // 차례 놀이(한 번만 읽는 안내)는 칭찬한 뒤 다음 팀을 부르면 된다. 신호 놀이는 신호가 막 바뀌었거나 곧 바뀔 때 칭찬하지 않는다.
   &&(cue?.once||(!changed&&s.cueLeftMs>=PRAISE_ROOM_MS)))
   if(speak(VOICE_LINES.good,{tone:'normal'}))lastPraise=now();
  if(!cue){key='';return;}
  if(!changed)return;
  key=cue.key;
  // 지난 신호를 뒤늦게 말하지 않는다.
  later=later.filter(x=>!x.cue);
  if(!cue.say)return;
  const first=phaseStart||eventStart;
  if(cue.once&&said.has(cue.key)){
   // 이미 한 안내: 얼음이 풀렸을 때만 '다시 움직여요'를 손뼉으로 알린다.
   if(thawed&&!first)io.change();
   return;
  }
  if(cue.once)said.add(cue.key);
  if(counting&&!cue.mustHear){if(!first)io.change();return;}
  // 판 이름·이벤트 소리가 방금 났으면 손뼉을 또 치지 않게, 되풀이 신호라도 이번에는 읽는다.
  const opts:SayOptions={tone:s.tone,cue:!cue.listen&&!first};
  const ok=counting?speak(cue.say,{...opts,priority:true},true)
   :first||keep&&busy()?queueCue(cue.say,opts,cue.rule)
   // 앞말이 우선 말이었어도(막 끝난 10초 알림, 방금 부른 '어느 칸을 고를까요?') 안내기가 이 신호를 건너뛰지 않게 한다.
   :speak(cue.say,{...opts,priority:lastPriority},cue.rule);
  if(ok){open.once=cue.once?cue.key:null;if(cue.listen)urgent=true;}
  // 방금 읽은 말과 똑같은 새 신호(예: 얼음이 풀리며 다시 읽은 '새!' 뒤의 '새!')는 읽지 않으므로 손뼉으로 알린다.
  else if(!first&&(!io.ready()||cue.listen&&!resumed&&!busy()))io.change();
 }};
}

/** 결과를 말로 알리는 문장. 화면 큰 제목과 뜻이 같다. 점수가 없거나 연습만 했으면 함께 한 것을 말한다. 손들기가 있는 놀이는 그것을 한 번 묻는다. */
export function resultSayOf(game:SignatureGameDef,state:FunState,solo=false):string{
 const summary=resultSummary(state,game);
 if(summary.practiceOnly)return `오늘은 연습까지 했어요.${game.warmupOnly?'':' 본게임은 다음에 해 봐요.'}`;
 const ask=game.handsUp;
 if(ask){const line=(solo&&ask.solo?ask.solo:ask.say).replace(/^🙋\s*/u,'');return hasScores(state)?`${scoreSay(state,summary)} ${line}`:line;}
 return game.resultSay?.(state)??scoreSay(state,summary);
}
function scoreSay(state:FunState,summary:ReturnType<typeof resultSummary>):string{
 if(!state.scores.some(v=>v>0))return state.endedBy==='teacher'?'여기까지 함께 했어요!':'모두 함께 끝까지 했어요!';
 if(state.teams===1)return `우리 반이 ${state.scores[0]}점을 모았어요!`;
 const names=summary.winners.map(i=>TEAM_NAMES[i]).join(', ');
 return summary.tie?`${names}! 함께 우승했어요!`:`오늘의 우승은… ${names}! 모두 애썼어요.`;
}
