import {useEffect,useState} from 'react';
import {PART_LABEL,SPOT_ROUNDS,spotRounds,type PartId} from '../../../domain/solo/riddles';
import {sfxChange,sfxPop,sfxSuccess} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {partsPose} from './dropPoses';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const PARTS:readonly {id:PartId;emoji:string}[]=[{id:'left',emoji:'👈'},{id:'right',emoji:'👉'},{id:'legs',emoji:'🦵'},{id:'lean',emoji:'↔️'}];
const SAY={look:'나처럼 해 봐. 그대로 멈춰!',curtain:'자세를 풀지 마!',find:'어디가 달라졌을까?'} as const;
/** 달라진 한 곳: 자세를 몸으로 외우고, 커튼 뒤에 바뀐 곳을 누른다. */
export function SpotGame({game,paused,still,say,finish}:SoloEngineProps){
 const [rounds]=useState(()=>spotRounds()),[i,setI]=useState(0),[step,setStep]=useState<'look'|'curtain'|'find'|'tell'>('look'),[log,setLog]=useState<boolean[]>([]);
 const round=rounds[i],right=log[i];
 useEffect(()=>{if(step!=='tell')say(SAY[step],{after:step!=='look'});},[i,step,say]);
 useAfter(step==='find'?null:`${i}-${step}`,step==='look'?(i<2?5200:4400):step==='curtain'?2000:3000,()=>{
  if(step==='look'){setStep('curtain');sfxChange();}
  else if(step==='curtain')setStep('find');
  else if(i+1<SPOT_ROUNDS){setI(i+1);setStep('look');}
  else{const n=log.filter(Boolean).length;finish({headline:n===SPOT_ROUNDS?'여섯 곳을 모두 찾았어요!':`${SPOT_ROUNDS}번 가운데 ${n}번 찾았어요!`,complete:true,metrics:{'찾은 곳':`${SPOT_ROUNDS}번 중 ${n}번`}});}
 },paused);
 const choose=(id:string)=>{const ok=id===round.changed;setLog([...log,ok]);setStep('tell');if(ok)sfxSuccess();else sfxPop();say(`${ok?'맞아!':'아깝다!'} 달라진 곳은 ${PART_LABEL[round.changed]}!`,{after:true});};
 return <div className="solo-run" data-solo-run={game.id} data-round={i} data-step={step} data-changed={round.changed}>
  <SoloDots total={SPOT_ROUNDS} now={i} marks={log.map(ok=>ok?'⭕':'💧')}/>
  <SoloStage step={`${i}-${step}`} cue={step==='look'?'똑같이 따라 해요':step==='curtain'?'그대로 멈춰요!':step==='find'?'어디가 달라졌나요?':`${right?'맞아요!':'아까워요!'} ${PART_LABEL[round.changed]}`}>
   {step==='curtain'?<span className="solo-curtain" role="img" aria-label="커튼이 닫혔어요">🎪</span>:<DropFigure still={still} pose={partsPose(step==='look'?round.before:round.after)} face={step==='tell'&&!right?'wink':undefined} title="자세를 잡은 물방울"/>}
  </SoloStage>
  {step==='find'&&<SoloAnswers items={PARTS.map(p=>({...p,label:PART_LABEL[p.id].replace('화면 ','')}))} onPick={choose}/>}
 </div>;
}
