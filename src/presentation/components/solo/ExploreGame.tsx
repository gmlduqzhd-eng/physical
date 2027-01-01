import {useEffect,useRef,useState} from 'react';
import {SCAPE_ROUNDS,scapeRounds} from '../../../domain/solo/sounds';
import {sfxChange,sfxScape} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const ASK='소리를 몇 개 알아맞혔나요?';
const OPTIONS=[{label:'다섯 개 모두',headline:'귀가 정말 밝은 탐험가예요!'},{label:'3~4개',headline:'소리를 거의 다 알아챘어요!'},{label:'1~2개',headline:'알쏭달쏭한 소리가 많았지요!'},{label:'모르겠던 소리뿐',headline:'새로운 소리를 다섯 개나 만났어요!'}] as const;
const LISTEN_MS=7000,MOVE_MS=6500;
/** 소리 탐험가: 소리만 듣고 떠오르는 대로 움직인 다음, 무슨 소리였는지 듣고 함께 움직인다. */
export function ExploreGame({game,paused,still,say,finish}:SoloEngineProps){
 const [list]=useState(()=>scapeRounds()),[round,setRound]=useState(0),[step,setStep]=useState<'hello'|'listen'|'move'|'ask'>('hello'),[mute,setMute]=useState(false);
 const now=list[round],stop=useRef<(()=>void)|null>(null);
 useEffect(()=>{if(step==='hello')say('눈을 감아도 좋아. 들리는 소리를 몸으로 보여 줘!',{priority:true});else if(step==='move')say(now.say,{priority:true});else if(step==='ask')say(ASK,{after:true});},[step,now,say]);
 // 소리를 낼 수 없으면(효과음을 껐거나 소리가 막힌 기기) 그림 조각으로 알려 준다.
 useEffect(()=>{
  if(step!=='listen'&&step!=='move'||paused)return;
  const end=sfxScape(now.id,(step==='listen'?LISTEN_MS:MOVE_MS)/1000);stop.current=end;
  if(step==='listen')setMute(!end);
  return()=>{end?.();stop.current=null;};
 },[step,round,paused,now.id]);
 useAfter(step==='ask'?null:`${round}-${step}`,step==='hello'?4200:step==='listen'?LISTEN_MS:MOVE_MS,()=>{
  if(step==='hello')setStep('listen');
  else if(step==='listen'){sfxChange();setStep('move');}
  else if(round+1<SCAPE_ROUNDS){setRound(round+1);setStep('listen');}
  else setStep('ask');
 },paused);
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={step} data-scape={now.id}>
  <SoloDots total={SCAPE_ROUNDS} now={step==='ask'?SCAPE_ROUNDS:round} marks={list.slice(0,round+(step==='move'?1:0)).map(s=>s.emoji)}/>
  <SoloStage step={`${round}-${step}`} cue={step==='ask'?'다 했어요!':step==='move'?`${now.emoji} ${now.cue}`:step==='listen'?'🎧 무슨 소리일까요?':'🎧 귀를 쫑긋!'} pics={step==='listen'&&mute?[now.emoji]:undefined} note={step==='listen'&&mute?'소리가 나지 않아 그림으로 알려 줘요.':undefined}>
   <DropFigure still={still} move={step==='ask'?'cheer':step==='move'?now.move:'look'} face={step==='listen'?'sleep':undefined} title={step==='move'?`${now.label}에 맞춰 움직이는 물방울`:'소리를 듣는 물방울'}/>
  </SoloStage>
  {step==='ask'&&<SoloAnswers wide ask={ASK} items={OPTIONS.map((o,i)=>({id:String(i),label:o.label}))} onPick={id=>{const o=OPTIONS[Number(id)];finish({headline:o.headline,complete:true,metrics:{'알아맞힌 소리':o.label}});}}/>}
 </div>;
}
