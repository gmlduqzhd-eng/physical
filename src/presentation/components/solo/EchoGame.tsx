import {useEffect,useRef,useState} from 'react';
import {BEAT_TEXT,ECHO_ROUNDS,echoBeatMs,echoPatterns} from '../../../domain/solo/rhythms';
import {sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const ASK='몇 번 똑같이 돌려줬나요?';
const OPTIONS=[{label:'여섯 번 모두',headline:'완벽한 메아리였어요!'},{label:'4~5번',headline:'메아리가 아주 잘 울렸어요!'},{label:'2~3번',headline:'메아리가 점점 또렷해졌어요!'},{label:'0~1번',headline:'박자가 꽤 어려웠지요!'}] as const;
/** 메아리 박자: 물방울이 네 박을 내고, 곧바로 학생이 네 박을 돌려준다. 첫 판만 말로 차례를 알려 준다. */
export function EchoGame({game,paused,still,say,finish}:SoloEngineProps){
 const [patterns]=useState(()=>echoPatterns()),[round,setRound]=useState(0),[turn,setTurn]=useState<'hello'|'listen'|'you'|'mine'|'ask'>('hello'),[beat,setBeat]=useState(-1);
 const pattern=patterns[round],ms=echoBeatMs(round),bar=turn==='listen'||turn==='mine';
 const next=useRef(()=>{});
 useEffect(()=>{next.current=()=>{
  if(turn==='listen')setTurn(round===0?'you':'mine');
  else if(round+1<ECHO_ROUNDS){setRound(round+1);setTurn('listen');}
  else setTurn('ask');
 };});
 useEffect(()=>{if(turn==='hello')say('내가 먼저 할게. 잘 들어 봐.',{priority:true});else if(turn==='you')say('이제 네 차례! 똑같이 돌려줘.',{priority:true});else if(turn==='ask')say(ASK,{after:true});},[turn,say]);
 useAfter(turn==='hello'||turn==='you'?turn:null,turn==='hello'?3200:3400,()=>setTurn(turn==='hello'?'listen':'mine'),paused);
 // 네 박을 소리 시계에 한꺼번에 걸어 둔다. 멈추면 모두 거두고, 이어 하면 이 마디를 처음부터 다시 낸다.
 useEffect(()=>{
  if(!bar||paused)return;
  const sounds=pattern.map((b,i)=>turn==='mine'?sfxTimed('tick',i*ms):b==='rest'?null:sfxTimed(b==='stomp'?'step':'beat',i*ms));
  const timers=pattern.map((_,i)=>window.setTimeout(()=>setBeat(i),i*ms));
  const end=window.setTimeout(()=>{setBeat(-1);next.current();},pattern.length*ms);
  return()=>{sounds.forEach(stop=>stop?.());timers.forEach(t=>window.clearTimeout(t));window.clearTimeout(end);setBeat(-1);};
 },[bar,turn,round,paused,pattern,ms]);
 const mine=turn==='mine',now=beat>=0?pattern[beat]:undefined,hidden=mine&&round>=2;
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={turn}>
  <SoloDots total={ECHO_ROUNDS} now={turn==='ask'?ECHO_ROUNDS:round}/>
  <SoloStage step={turn} cue={turn==='ask'?'다 했어요!':mine||turn==='you'?'🫵 네 차례!':'👂 잘 들어요'}>
   <DropFigure still={still} move={turn==='ask'?'cheer':mine||turn==='you'?'look':now==='stomp'?'stomp':now==='clap'?'clap':'freeze'} hold={bar} title="박자를 치는 물방울"/>
  </SoloStage>
  {bar&&<ol className="solo-beats" aria-hidden="true">{pattern.map((b,i)=><li key={i} data-now={i===beat||undefined} data-beat={hidden?undefined:b}>{!hidden&&(mine||i<=beat)?<><span>{BEAT_TEXT[b].emoji}</span>{BEAT_TEXT[b].label}</>:<span>·</span>}</li>)}</ol>}
  {turn==='ask'&&<SoloAnswers wide ask={ASK} items={OPTIONS.map((o,i)=>({id:String(i),label:o.label}))} onPick={id=>{const o=OPTIONS[Number(id)];finish({headline:o.headline,complete:true,metrics:{'똑같이 돌려준 박자':o.label}});}}/>}
 </div>;
}
