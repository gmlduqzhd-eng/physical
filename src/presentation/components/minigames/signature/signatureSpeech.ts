import type {FunPhase,FunState,SurpriseKind} from '../../../../domain/funLoop';
import {TEAM_NAMES,resultSummary} from '../../../../domain/funLoop';
import type {SignatureCue,SignatureGameDef} from '../../../../domain/signatureGames';
import type {SayOptions,SpeechPrefs,SpeechStatus,SpeechTone} from '../../../../application/speechAnnouncer';
import {VOICE_LINES} from '../../../../application/voiceLines';

/**
 * 대표 게임의 말하기 순서를 정한다(React와 상관없는 순수 로직: 테스트에서 가짜 안내기로 검사한다).
 *
 * - 판 이름(연습 판·본게임·마지막 승부)은 VOICE_LINES 한 마디로 말하고, 첫 신호는 그 말이 끝난 뒤에 이어 말한다.
 * - 되풀이되는 신호는 처음만 읽고(cue), 듣고 반응하는 신호(listen)는 늘 읽는다. sayKey가 같은 안내는 한 판에 한 번만 한다.
 * - 마지막 5초에는 수만 세고, 신호가 바뀌면 손뼉 소리로만 알린다.
 * - 칭찬은 선생님이 점수를 확인한 바로 뒤에, 신호와 겹치지 않을 때만 가끔 한다.
 * 호루라기 같은 소리는 엔진(useFunEngine)이 먼저 내고, 안내기가 그 소리가 끝난 뒤에 말을 꺼낸다.
 */
/** 칭찬은 이 시간에 한 번까지만. */ export const PRAISE_GAP_MS=20_000;
/** 다음 신호까지 이만큼 남아 있을 때만 칭찬한다(신호를 덮지 않게). */ export const PRAISE_ROOM_MS=2500;
/** 수를 세는 동안(마지막 5초)에는 보통 신호를 읽지 않는다. */ export const COUNT_ONLY_SECONDS=5;
/** 말을 꺼내고 이 안에 멈추면 다 듣지 못한 것으로 보고, 다시 시작할 때 한 번 더 말한다. */ const CUT_BY_PAUSE_MS=2500;

/** 이 기기에서 지금 말이 나오는지(꺼 두었거나 한국어 목소리가 없으면 화면이 손뼉 소리로 대신 알린다). */
export const voiceReady=(prefs:Pick<SpeechPrefs,'on'>,status:SpeechStatus)=>prefs.on&&(status==='ok'||status==='unknown');

/** 신호의 이름. 이 이름이 바뀔 때만 말하거나 손뼉을 친다. */
export const cueSpeechKey=(phase:FunPhase,index:number,cue:Pick<SignatureCue,'text'|'say'|'sayKey'>)=>`${phase}:${cue.sayKey??`${index}:${cue.say??cue.text}`}`;

export interface SpeechSnapshot {
 phase:FunPhase;paused:boolean;
 /** 지금 신호(시범·결과에서는 null). */ cue:{key:string;say:string;once:boolean;listen:boolean;rule:boolean}|null;
 frozen:boolean;tone:SpeechTone;
 event:{seq:number;kind:SurpriseKind;line:string}|null;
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

export function createSpeechDirector(io:SpeechPorts):{update:(s:SpeechSnapshot)=>void}{
 const now=io.now??(()=>Date.now());
 let phase:FunPhase|null=null,key='',eventSeq=0,count:string|null=null,scores:readonly number[]=[],wasPaused=false,wasFrozen=false,complete=false;
 let lastPraise=-Infinity;
 // 바로 앞에 한 말이 끊기면 안 되는 말(판 이름·깜짝 이벤트·칭찬·규칙)이면 다음 신호는 그 뒤에 이어 말한다.
 let keep=false;
 const said=new Set<string>();
 let lastOnce:{key:string;at:number}|null=null;
 const speak=(text:string,opts:SayOptions,keepIt=true)=>{const ok=io.say(text,opts);if(ok)keep=keepIt;return ok;};
 return {update(s){
  if(s.paused){
   // 새로고침 뒤 이어 하기: 이미 하던 판이므로 '이제 본게임!'을 다시 말하지 않는다.
   if(phase===null){phase=s.phase;scores=s.scores;}
   if(!wasPaused&&lastOnce&&now()-lastOnce.at<CUT_BY_PAUSE_MS)said.delete(lastOnce.key);
   wasPaused=true;return;
  }
  const resumed=wasPaused;wasPaused=false;
  const phaseStart=phase!==s.phase;phase=s.phase;
  if(s.phase==='result'){
   if(!phaseStart)return;
   speak(VOICE_LINES.result,{priority:true,tone:'excited'});
   speak(s.result,{after:true,tone:s.tone});
   return;
  }
  const scored=!phaseStart&&s.scores.some((v,i)=>v>(scores[i]??0));scores=s.scores;
  if(s.complete){
   if(!complete)speak('해냈어요!',{priority:true,tone:'excited'});
   complete=true;return;
  }
  complete=false;
  const counting=s.finalLeft!==null&&s.finalLeft<=COUNT_ONLY_SECONDS;
  const line=phaseStart?PHASE_LINE[s.phase]:undefined;
  if(line)speak(line,{priority:true,tone:s.tone});
  if(s.count&&s.count!==count)speak(s.count,{priority:true,tone:'excited',noEarcon:true});
  count=s.count;
  const eventStart=!!s.event&&s.event.seq!==eventSeq;
  if(s.event)eventSeq=s.event.seq;
  // 수를 세는 동안에는 이벤트 이름을 읽지 않는다(이벤트 소리와 큰 글씨가 알린다). '얼음'만은 바로 말한다.
  if(eventStart&&(!counting||s.event!.kind==='freeze'))speak(s.event!.line,{priority:true,tone:'excited',after:s.event!.kind!=='freeze'&&keep&&io.busy()});
  const thawed=wasFrozen&&!s.frozen;wasFrozen=s.frozen;
  const cue=s.cue;
  const changed=!!cue&&(cue.key!==key||resumed);
  if(scored&&s.praise&&s.phase!=='tutorial'&&s.finalLeft===null&&!phaseStart&&!eventStart&&!s.frozen&&now()-lastPraise>=PRAISE_GAP_MS&&!io.busy()
   // 차례 놀이(한 번만 읽는 안내)는 칭찬한 뒤 다음 팀을 부르면 된다. 신호 놀이는 신호가 막 바뀌었거나 곧 바뀔 때 칭찬하지 않는다.
   &&(cue?.once||(!changed&&s.cueLeftMs>=PRAISE_ROOM_MS)))
   if(speak(VOICE_LINES.good,{tone:'normal'}))lastPraise=now();
  if(!cue){key='';return;}
  if(!changed)return;
  key=cue.key;
  if(!cue.say)return;
  const first=phaseStart||eventStart;
  if(cue.once&&said.has(cue.key)){
   // 이미 한 안내: 얼음이 풀렸을 때만 '다시 움직여요'를 손뼉으로 알린다.
   if(thawed&&!first)io.change();
   return;
  }
  if(cue.once)said.add(cue.key);
  if(counting){if(!first)io.change();return;}
  // 판 이름·이벤트 소리가 방금 났으면 손뼉을 또 치지 않게, 되풀이 신호라도 이번에는 읽는다.
  // 우선 말(10초 알림 등)이 막 끝났어도 안내기가 이 신호를 건너뛰지 않게 한다.
  if(speak(cue.say,{tone:s.tone,after:first||keep,priority:keep&&!first&&!io.busy(),cue:!cue.listen&&!first},cue.rule)){if(cue.once)lastOnce={key:cue.key,at:now()};}
  else if(!io.ready()&&!first)io.change();
 }};
}

/** 결과를 말로 알리는 문장. 화면 큰 제목과 뜻이 같다. 점수가 없거나 연습만 했으면 함께 한 것을 말한다. */
export function resultSayOf(game:SignatureGameDef,state:FunState):string{
 const summary=resultSummary(state,game);
 if(summary.practiceOnly)return '오늘은 연습까지 했어요. 본게임은 다음에 해 봐요.';
 const own=game.resultSay?.(state);
 if(own)return own;
 if(!state.scores.some(v=>v>0))return state.endedBy==='teacher'?'여기까지 함께 했어요!':'모두 함께 끝까지 했어요!';
 if(state.teams===1)return `우리 반이 ${state.scores[0]}점을 모았어요!`;
 const names=summary.winners.map(i=>TEAM_NAMES[i]).join(', ');
 return summary.tie?`${names}! 함께 우승했어요!`:`오늘의 우승은… ${names}! 모두 애썼어요.`;
}
