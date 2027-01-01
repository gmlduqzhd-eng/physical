import {useEffect,useState} from 'react';
import {keepRounds} from '../../../domain/solo/rhythms';
import {sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import {useBeats} from './useBeats';
import type {SoloEngineProps} from './engine';

const ASK='소리가 돌아왔을 때, 발이 몇 번 딱 맞았나요?';
const OPTIONS=[{label:'네 번 모두',headline:'마음속 북이 한 번도 안 멈췄어요!'},{label:'세 번',headline:'마음속 북이 아주 또렷했어요!'},{label:'두 번',headline:'마음속 북소리가 들리기 시작했어요!'},{label:'한 번이나 0번',headline:'소리 없이 걷기가 꽤 어려웠지요!'}] as const;
/** 사라지는 박자: 북소리에 맞춰 걷다가, 소리가 사라져도 같은 빠르기로 걷는다. 돌아온 소리와 발이 맞았는지는 학생이 안다. */
export function KeepGame({game,paused,still,say,finish}:SoloEngineProps){
 const [rounds]=useState(()=>keepRounds()),[round,setRound]=useState(0),[step,setStep]=useState<'hello'|'walk'|'ask'>('hello');
 const r=rounds[round],silent=(i:number)=>i>=r.lead&&i<r.lead+r.gap;
 useEffect(()=>{if(step==='hello')say(round===0?'북소리에 발을 맞춰 걸어. 소리가 사라져도 계속 걷는 거야!':round===2?'이번에는 더 오래 사라진다!':'한 번 더!',{priority:round===0});else if(step==='ask')say(ASK,{after:true});},[step,round,say]);
 useAfter(step==='hello'?`h${round}`:null,round===0?5200:round===2?3200:2000,()=>setStep('walk'),paused);
 const beat=useBeats(step==='walk'?`w${round}`:null,{count:r.lead+r.gap+r.back,ms:r.ms,paused,sound:(i,at)=>silent(i)?null:sfxTimed(i%4===0?'step':'beat',at),onEnd:()=>{if(round+1<rounds.length){setRound(round+1);setStep('hello');}else setStep('ask');}});
 const gone=beat>=0&&silent(beat),back=beat>=r.lead+r.gap;
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={step==='walk'?gone?'gone':back?'back':'walk':step}>
  <SoloDots total={rounds.length} now={step==='ask'?rounds.length:round}/>
  <SoloStage step={step==='walk'?gone?'gone':back?'back':'walk':step} cue={step==='ask'?'다 했어요!':step==='hello'?'🥁 걸을 준비!':gone?'🤫 마음속으로 계속!':back?'🥁 돌아왔다!':'🥁 쿵짝쿵짝 걸어요'}>
   <DropFigure still={still} hold={gone} move={step==='ask'||back?'cheer':step==='hello'?'look':gone?'freeze':'march'} face={gone?'oh':undefined} title={gone?'귀를 기울이는 물방울':'걷는 물방울'}/>
  </SoloStage>
  {step==='ask'&&<SoloAnswers wide ask={ASK} items={OPTIONS.map((o,i)=>({id:String(i),label:o.label}))} onPick={id=>{const o=OPTIONS[Number(id)];finish({headline:o.headline,complete:true,metrics:{'발이 맞은 횟수':o.label}});}}/>}
 </div>;
}
