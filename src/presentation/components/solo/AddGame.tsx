import {useEffect,useState} from 'react';
import {ADD_ROUNDS,addRounds,type AddRound} from '../../../domain/solo/riddles';
import type {DropMove} from '../../../domain/solo/types';
import {sfxPop,sfxSuccess,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter,sayMs} from './useAfter';
import {useBeats} from './useBeats';
import type {SoloEngineProps} from './engine';

const beatsOf=(r:AddRound):DropMove[]=>{const one=r.parts.flatMap(p=>Array<DropMove>(p.n).fill(p.move));return Array.from({length:r.groups??1},()=>one).flat();};
/** 처음 두 판은 물방울이 함께 하고, 그 뒤로는 혼자 한다. */
const TOGETHER=2,BEAT_MS=720;
/** 동작 더하기: 들은 만큼 몸으로 하고 모두 몇 번인지 고른다. */
export function AddGame({game,paused,still,say,finish}:SoloEngineProps){
 const [rounds]=useState(()=>addRounds()),[i,setI]=useState(0),[step,setStep]=useState<'hear'|'do'|'ask'|'tell'>('hear'),[log,setLog]=useState<boolean[]>([]);
 const r=rounds[i],beats=beatsOf(r),right=log[i],together=i<TOGETHER,hear=i===TOGETHER?`이제 너 혼자 해 봐. ${r.say}`:r.say;
 useEffect(()=>{if(step==='hear')say(hear,{priority:true});else if(step==='ask')say('모두 몇 번이지?',{after:true});},[step,hear,say]);
 useAfter(step==='hear'||step==='tell'?`${i}-${step}`:null,step==='hear'?sayMs(hear,2400):2800,()=>{
  if(step==='hear')setStep('do');
  else if(i+1<ADD_ROUNDS){setI(i+1);setStep('hear');}
  else{const n=log.filter(Boolean).length;finish({headline:n===ADD_ROUNDS?'여섯 문제를 모두 맞혔어요!':`${ADD_ROUNDS}문제 가운데 ${n}문제 맞혔어요!`,complete:true,metrics:{'맞힌 문제':`${ADD_ROUNDS}개 중 ${n}개`}});}
 },paused);
 // 혼자 할 때는 세어 주지 않는다: 마칠 시간만 넉넉히 준다.
 const beat=useBeats(step==='do'?`d${i}`:null,{count:beats.length+(together?1:2),ms:BEAT_MS,paused,sound:(n,at)=>together&&n<beats.length?sfxTimed('beat',at):null,onEnd:()=>setStep('ask')});
 const choose=(id:string)=>{const ok=Number(id)===r.total;setLog([...log,ok]);setStep('tell');if(ok)sfxSuccess();else sfxPop();say(`${ok?'맞아!':'아깝다!'} 모두 ${r.total}번이야.`,{after:true});};
 const doing=step==='do'&&together&&beat>=0&&beat<beats.length;
 return <div className="solo-run" data-solo-run={game.id} data-round={i} data-step={step} data-total={r.total}>
  <SoloDots total={ADD_ROUNDS} now={i} marks={log.map(ok=>ok?'⭕':'💧')}/>
  <SoloStage step={`${i}-${step}`} cue={step==='ask'?'모두 몇 번?':step==='tell'?`${right?'맞아요!':'아까워요!'} 모두 ${r.total}번`:r.cue}>
   <DropFigure still={still} hold={doing} move={step==='tell'?(right?'cheer':'melt'):doing?(beat%2?'freeze':beats[beat]):step==='hear'&&together?beats[0]:'look'} title={together?'함께 세는 물방울':'지켜보는 물방울'}/>
  </SoloStage>
  {step==='ask'&&<SoloAnswers items={r.options.map(n=>({id:String(n),label:`${n}번`}))} onPick={choose}/>}
 </div>;
}
