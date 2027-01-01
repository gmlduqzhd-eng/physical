import {useEffect,useState} from 'react';
import {danceCode} from '../../../domain/solo/making';
import {MOVE_CARDS,cardOf} from '../../../domain/solo/riddles';
import type {DropMove} from '../../../domain/solo/types';
import {addMade} from '../../../domain/solo/book';
import {changeBook} from '../../../application/soloBookStore';
import {sfxNote,sfxTap,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloSlots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import {useBeats} from './useBeats';
import type {SoloEngineProps} from './engine';

const SLOTS=4,BEATS=4;
/** 칸마다 네 음씩, 우리가 지은 가락. */
const TUNE=[72,76,79,76, 74,77,81,77, 76,79,84,79, 79,77,74,72] as const;
const PASSES=[{ms:600,cue:'천천히 같이 춰요',say:'멋지다! 천천히 같이 춰 보자.'},{ms:480,cue:'신나게 같이 춰요',say:'이번에는 신나게!'},{ms:480,cue:'🫵 너 혼자 춰요',say:'마지막은 너 혼자! 나는 손뼉을 칠게.'}] as const;
/** 네 칸 춤: 동작 네 개를 놓으면 춤이 된다. 두 번은 물방울과 함께, 마지막은 혼자 춘다. */
export function DanceGame({game,paused,still,say,finish}:SoloEngineProps){
 const [picked,setPicked]=useState<DropMove[]>([]),[pass,setPass]=useState(0),[step,setStep]=useState<'pick'|'ready'|'dance'>('pick');
 const p=PASSES[pass],alone=pass===PASSES.length-1;
 useEffect(()=>{if(step==='pick')say('동작 네 개를 놓으면 춤이 돼! 같은 걸 또 골라도 좋아.',{after:true});else if(step==='ready')say(p.say,{after:true});},[step,p,say]);
 useAfter(step==='ready'?`r${pass}`:null,3600,()=>setStep('dance'),paused);
 const beat=useBeats(step==='dance'?`d${pass}`:null,{count:SLOTS*BEATS,ms:p.ms,paused,
  sound:(i,at)=>{const note=sfxNote(TUNE[i],at),drum=i%BEATS===0?sfxTimed('step',at):alone?sfxTimed('beat',at):null;return()=>{note?.();drum?.();};},
  onEnd:()=>{
   if(!alone){setPass(pass+1);setStep('ready');return;}
   const cards=picked.map(cardOf);changeBook(b=>addMade(b,danceCode(cards)));
   finish({headline:'내 네 칸 춤이 완성됐어요!',note:`${cards.map(c=>c.label).join(' → ')} · 만들고 모으기에 남겨 뒀어요`,complete:true,metrics:{'내 춤':cards.map(c=>c.label).join(' → ')}});
  }});
 const add=(id:string)=>{if(picked.length>=SLOTS)return;const next=[...picked,id as DropMove];setPicked(next);sfxTap();if(next.length===SLOTS)setStep('ready');};
 const slot=beat>=0?Math.floor(beat/BEATS):-1,now=slot>=0?cardOf(picked[slot]):null;
 return <div className="solo-run" data-solo-run={game.id} data-round={pass} data-step={step}>
  <SoloDots total={PASSES.length} now={pass}/>
  <SoloStage step={`${pass}-${step}-${slot}`} cue={step==='pick'?`동작 네 개 놓기 · ${picked.length}/${SLOTS}`:now?now.label:p.cue}>
   {step!=='pick'&&<DropFigure still={still} move={now?(alone?'clap':now.move):'sway'} face={alone?'wink':undefined} title={alone?'손뼉 치며 보는 물방울':'함께 춤추는 물방울'}/>}
  </SoloStage>
  <SoloSlots items={Array.from({length:SLOTS},(_,i)=>picked[i]?{figure:<DropFigure move={picked[i]} hold/>,label:cardOf(picked[i]).label}:null)} now={slot>=0?slot:undefined} label="내 네 칸 춤"/>
  {step==='pick'&&<SoloAnswers ask="동작 고르기" quiet items={MOVE_CARDS.map(c=>({id:c.move,label:c.label,figure:<DropFigure move={c.move} hold/>}))} onPick={add}/>}
 </div>;
}
