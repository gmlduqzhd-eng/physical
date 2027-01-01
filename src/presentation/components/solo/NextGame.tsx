import {useEffect,useState} from 'react';
import {NEXT_ROUNDS,nextRounds} from '../../../domain/solo/riddles';
import {sfxPop,sfxSuccess,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const STEP_MS=1250;
/** 다음은 뭘까: 물방울의 동작을 따라 하며 숨은 규칙을 찾고, 다음 동작을 고른다. */
export function NextGame({game,paused,still,say,finish}:SoloEngineProps){
 const [rounds]=useState(()=>nextRounds()),[i,setI]=useState(0),[at,setAt]=useState(0),[step,setStep]=useState<'ready'|'show'|'ask'|'tell'>('ready'),[log,setLog]=useState<boolean[]>([]);
 const r=rounds[i],right=log[i];
 useEffect(()=>{if(step==='ready')say(i===0?'나를 따라 해 봐. 숨은 규칙이 있어!':'이번 규칙은 뭘까?',{after:true});else if(step==='ask')say('그다음은 뭘까?',{after:true});},[step,i,say]);
 useAfter(step==='ask'?null:`${i}-${step}-${at}`,step==='ready'?(i===0?3800:2200):step==='tell'?3000:STEP_MS,()=>{
  if(step==='ready'){setAt(0);setStep('show');sfxTimed('beat');}
  else if(step==='show'){if(at+1<r.shown.length){setAt(at+1);sfxTimed('beat');}else setStep('ask');}
  else if(i+1<NEXT_ROUNDS){setI(i+1);setAt(0);setStep('ready');}
  else{const n=log.filter(Boolean).length;finish({headline:n===NEXT_ROUNDS?'숨은 규칙을 모두 찾았어요!':`규칙 ${NEXT_ROUNDS}개 가운데 ${n}개를 찾았어요!`,complete:true,metrics:{'찾은 규칙':`${NEXT_ROUNDS}개 중 ${n}개`}});}
 },paused);
 const choose=(id:string)=>{const ok=id===r.next.move;setLog([...log,ok]);setStep('tell');if(ok)sfxSuccess();else sfxPop();say(`${ok?'맞아!':'아깝다!'} 다음은 ${r.next.label}!`,{after:true});};
 const seen=step==='ready'?0:step==='show'?at+1:r.shown.length,now=r.shown[at];
 return <div className="solo-run" data-solo-run={game.id} data-round={i} data-step={step} data-next={r.next.move}>
  <SoloDots total={NEXT_ROUNDS} now={i} marks={log.map(ok=>ok?'⭕':'💧')}/>
  <SoloStage step={`${i}-${step}-${at}`} cue={step==='ready'?'똑같이 따라 해요':step==='show'?now.label:step==='ask'?'그다음은 뭘까요?':`${right?'맞아요!':'아까워요!'} ${r.next.label}`}>
   <DropFigure still={still} hold={step==='show'} move={step==='show'?now.move:step==='tell'?r.next.move:'look'} title="차례대로 움직이는 물방울"/>
  </SoloStage>
  <p className="solo-trail" aria-label="지금까지의 차례">{r.shown.map((c,n)=><span key={n} data-now={step==='show'&&n===at||undefined} data-hidden={n>=seen||undefined}>{n<seen?c.emoji:'·'}</span>)}<span data-last>{step==='tell'?r.next.emoji:'?'}</span></p>
  {step==='ask'&&<SoloAnswers items={r.options.map(c=>({id:c.move,label:c.label,emoji:c.emoji}))} onPick={choose}/>}
 </div>;
}
