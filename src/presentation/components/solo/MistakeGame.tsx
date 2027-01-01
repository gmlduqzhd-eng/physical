import {useEffect,useState} from 'react';
import {MISTAKE_ROUNDS,mistake} from '../../../domain/solo/battles';
import {MOVE_CARDS,cardOf,shuffle,type MoveCard} from '../../../domain/solo/riddles';
import type {DropMove} from '../../../domain/solo/types';
import {sfxPop,sfxSuccess,sfxTap,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloSlots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const NTH=['첫 번째','두 번째','세 번째'] as const,SIZE=NTH.length,CHOICES=6,STEP_MS=2100;
type Step='pick'|'same'|'swap'|'copy'|'find'|'tell';
/** 물방울의 실수 찾기: 내가 고른 세 동작을 함께 한 번 하고, 물방울이 다시 할 때 틀린 하나를 찾는다. */
export function MistakeGame({game,paused,still,say,finish}:SoloEngineProps){
 const [cards,setCards]=useState<MoveCard[]>(()=>shuffle(MOVE_CARDS,Math.random).slice(0,CHOICES)),[picked,setPicked]=useState<DropMove[]>([]),[shown,setShown]=useState<{at:number;shown:DropMove[]}|null>(null);
 const [round,setRound]=useState(0),[step,setStep]=useState<Step>('pick'),[i,setI]=useState(0),[log,setLog]=useState<boolean[]>([]);
 const right=log[round],wrong=shown&&cardOf(shown.shown[shown.at]);
 useEffect(()=>{
  if(step==='pick')say(round===0?'동작 세 개를 골라 줘!':'이번에는 어떤 동작 세 개?',{after:true});
  else if(step==='swap')say('이제 나 혼자 해 볼게. 너는 아까 그대로! 내가 틀린 곳을 찾아봐.',{after:true});
  else if(step==='find')say('몇 번째가 틀렸을까?',{after:true});
 },[step,round,say]);
 const running=step==='same'||step==='copy';
 useAfter(running?`${round}-${step}-${i}`:step==='swap'||step==='tell'?`${round}-${step}`:null,step==='swap'?5200:step==='tell'?3200:STEP_MS,()=>{
  if(running){if(i+1<SIZE){setI(i+1);sfxTimed('tick');}else{setI(0);setStep(step==='same'?'swap':'find');}}
  else if(step==='swap'){setStep('copy');sfxTimed('tick');}
  else if(round+1<MISTAKE_ROUNDS){setCards(shuffle(MOVE_CARDS,Math.random).slice(0,CHOICES));setPicked([]);setShown(null);setRound(round+1);setStep('pick');}
  else{const n=log.filter(Boolean).length;finish({headline:n===MISTAKE_ROUNDS?'물방울의 실수를 모두 찾았어요!':`${MISTAKE_ROUNDS}번 가운데 ${n}번 찾았어요!`,complete:true,metrics:{'찾은 실수':`${MISTAKE_ROUNDS}번 중 ${n}번`}});}
 },paused);
 const add=(id:string)=>{
  const move=cards[Number(id)].move;if(picked.includes(move)||picked.length>=SIZE)return;
  const next=[...picked,move];setPicked(next);sfxTap();
  if(next.length===SIZE){setShown(mistake(next,cards.map(c=>c.move)));setI(0);setStep('same');say(`${next.map(m=>cardOf(m).label).join(', ')}! 같이 하자!`,{priority:true});}
 };
 const choose=(id:string)=>{if(!shown||!wrong)return;const ok=Number(id)===shown.at;setLog([...log,ok]);setStep('tell');if(ok)sfxSuccess();else sfxPop();say(`${ok?'딱 걸렸네!':'헤헤, 못 찾았지!'} ${NTH[shown.at]}에 ${wrong.label}${tail(wrong.label)} 했어.`,{after:true});};
 const move=step==='same'?picked[i]:step==='copy'&&shown?shown.shown[i]:step==='tell'&&shown?shown.shown[shown.at]:'look';
 const slots=Array.from({length:SIZE},(_,n)=>picked[n]?{figure:<DropFigure move={picked[n]} hold/>,label:cardOf(picked[n]).label}:null);
 const secret=step==='swap'||step==='copy'||step==='find';
 return <div className="solo-run" data-solo-run={game.id} data-round={round} data-step={step} data-wrong={step==='find'?shown?.at:undefined}>
  <SoloDots total={MISTAKE_ROUNDS} now={round} marks={log.map(ok=>ok?'⭕':'💧')}/>
  <SoloStage step={`${round}-${step}-${i}`} cue={step==='pick'?`동작 세 개 고르기 · ${picked.length}/${SIZE}`:step==='same'?`${i+1}. ${cardOf(picked[i]).label}`:step==='swap'?'너는 아까 그대로!':step==='copy'?`${i+1}번째`:step==='find'?'몇 번째가 틀렸나요?':`${right?'찾았다!':'아까워요!'} ${NTH[shown!.at]}`}>
   {step!=='pick'&&<DropFigure still={still} hold={step==='copy'&&still} move={move} face={step==='copy'||step==='tell'?'wink':undefined} title={step==='tell'&&wrong?`${wrong.label}, 물방울이 틀린 동작`:'동작을 하는 물방울'}/>}
  </SoloStage>
  {!secret&&<SoloSlots items={slots} now={step==='same'?i:step==='tell'?shown?.at:undefined} label="내가 고른 세 동작"/>}
  {step==='pick'&&<SoloAnswers key={`p${round}`} ask="동작 고르기" quiet items={cards.map((c,n)=>({id:String(n),label:c.label,figure:<DropFigure move={c.move} hold/>}))} picked={cards.flatMap((c,n)=>picked.includes(c.move)?[String(n)]:[])} onPick={add}/>}
  {step==='find'&&<SoloAnswers items={NTH.map((label,n)=>({id:String(n),label,emoji:`${n+1}️⃣`}))} onPick={choose}/>}
 </div>;
}
/** 받침이 있으면 '을', 없으면 '를'. */
const tail=(word:string)=>(word.charCodeAt(word.length-1)-0xac00)%28?'을':'를';
