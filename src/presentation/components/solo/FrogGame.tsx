import {useEffect,useState} from 'react';
import {FROG_HALF,frogCalls} from '../../../domain/solo/riddles';
import {sfxPop} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const ASK='몇 번 헷갈렸나요?';
const OPTIONS=[{label:'한 번도 안 헷갈렸어요',headline:'진짜 청개구리가 나타났어요!'},{label:'1~3번',headline:'멋진 청개구리였어요!'},{label:'4~6번',headline:'반은 청개구리, 반은 그냥 개구리!'},{label:'더 많이',headline:'거꾸로 하기가 정말 헷갈리지요!'}] as const;
/** 청개구리 명령: 들은 말과 거꾸로 움직인다. 뒤의 절반에는 '진짜로'가 붙은 말이 섞이는데, 그때만 그대로 한다. */
export function FrogGame({game,paused,still,say,finish}:SoloEngineProps){
 const [calls]=useState(()=>frogCalls()),[i,setI]=useState(0),[step,setStep]=useState<'hello'|'call'|'show'|'twist'|'ask'>('hello');
 const c=calls[i];
 useEffect(()=>{
  if(step==='hello')say('내 말과 거꾸로 해야 해!',{priority:true});
  else if(step==='call')say(c.call,{priority:true});
  else if(step==='twist')say('이제부터 진짜로 라고 하면, 그때는 말한 대로 해!',{after:true});
  else if(step==='ask')say(ASK,{after:true});
 },[step,c,say]);
 useAfter(step==='ask'?null:`${i}-${step}`,step==='hello'?2800:step==='twist'?5200:step==='call'?(i<FROG_HALF?2900:2700):1700,()=>{
  if(step==='hello'||step==='twist')setStep('call');
  else if(step==='call'){setStep('show');sfxPop();}
  else if(i+1<calls.length){setI(i+1);setStep(i+1===FROG_HALF?'twist':'call');}
  else setStep('ask');
 },paused);
 return <div className="solo-run" data-solo-run={game.id} data-round={i} data-step={step} data-real={c.real||undefined}>
  <SoloDots total={calls.length} now={step==='ask'?calls.length:i}/>
  <SoloStage step={`${i}-${step}`} cue={step==='hello'?'🐸 거꾸로!':step==='twist'?'‘진짜로’는 그대로!':step==='ask'?'다 했어요!':step==='call'?`🐸 “${c.call}”`:c.cue}>
   <DropFigure still={still} move={step==='show'?c.move:step==='ask'?'cheer':'look'} face={step==='call'?'wink':undefined} title={step==='show'?c.cue:'명령하는 물방울'}/>
  </SoloStage>
  {step==='ask'&&<SoloAnswers wide ask={ASK} items={OPTIONS.map((o,n)=>({id:String(n),label:o.label}))} onPick={id=>{const o=OPTIONS[Number(id)];finish({headline:o.headline,complete:true,metrics:{'헷갈린 횟수':o.label}});}}/>}
 </div>;
}
