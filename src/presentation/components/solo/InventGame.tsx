import {useEffect,useState} from 'react';
import {BACK_WORDS,FRONT_WORDS,MOTIONS,POSTURES,SPEEDS,inventionHow,inventionName,moveCode,paceOf,type Invention,type MotionId,type PostureId,type SpeedId} from '../../../domain/solo/making';
import {shuffle} from '../../../domain/solo/riddles';
import {addMade} from '../../../domain/solo/book';
import {changeBook} from '../../../application/soloBookStore';
import {sfxSuccess,sfxTap,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import {mixMove} from './dropPoses';
import type {SoloEngineProps} from './engine';

const PICKS=['posture','motion','speed','front','back'] as const;
type Pick=typeof PICKS[number];
type Step=Pick|'together'|'alone';
const TEXT:Readonly<Record<Pick,{cue:string;say:string}>>={
 posture:{cue:'어떤 자세로?',say:'새 동작을 발명하자! 먼저 자세를 골라 봐.'},motion:{cue:'어떻게 움직일까?',say:'그 자세로 어떻게 움직일까?'},speed:{cue:'얼마나 빠르게?',say:'얼마나 빠르게 할까?'},
 front:{cue:'이름을 지어요 · 앞',say:'이제 이름을 짓자. 앞에 올 말을 골라 봐.'},back:{cue:'이름을 지어요 · 뒤',say:'뒤에 올 말은?'},
};
const WORDS=6,TOGETHER_MS=10_000,ALONE_MS=10_000;
/** 내 동작 발명: 자세·움직임·빠르기를 고를 때마다 물방울이 바로 해 보인다. 이름은 낱말을 골라 붙인다. */
export function InventGame({game,paused,still,say,finish}:SoloEngineProps){
 const [v,setV]=useState<Partial<Invention>>({}),[step,setStep]=useState<Step>('posture'),[words]=useState(()=>shuffle(FRONT_WORDS,Math.random).slice(0,WORDS));
 const posture=v.posture??'tall',motion=v.motion,pace=v.speed?paceOf(v.speed):1.2,name=v.front&&v.back?inventionName(v as Invention):'';
 useEffect(()=>{
  if(step==='together')say(`${name}! 나랑 같이 해 보자.`,{after:true});
  else if(step==='alone')say('이번에는 너 혼자! 네 마음대로 더 멋지게.',{after:true});
  else say(TEXT[step].say,{after:true});
 },[step,name,say]);
 useAfter(step==='together'||step==='alone'?step:null,step==='together'?TOGETHER_MS:ALONE_MS,()=>{
  if(step==='together'){sfxTimed('lap');setStep('alone');return;}
  const made=v as Invention;changeBook(b=>addMade(b,moveCode(made)));
  finish({headline:`‘${inventionName(made)}’ 발명 완성!`,note:`${inventionHow(made)} · 만들고 모으기에 남겨 뒀어요`,complete:true,metrics:{'내가 지은 동작':inventionName(made),'섞은 것':inventionHow(made)}});
 },paused);
 const choose=(id:string)=>{const key=step as Pick,i=PICKS.indexOf(key);setV({...v,[key]:id});setStep(PICKS[i+1]??'together');if(key==='back')sfxSuccess();else sfxTap();};
 const figure=(p:PostureId,m?:MotionId,speed?:SpeedId)=><DropFigure still={still} motion={mixMove(p,m??'sway')} hold={!m} pace={speed?paceOf(speed):1.2}/>;
 const items=step==='posture'?POSTURES.map(p=>({id:p.id,label:p.label,figure:figure(p.id)})):step==='motion'?MOTIONS.map(m=>({id:m.id,label:m.label,figure:figure(posture,m.id)})):step==='speed'?SPEEDS.map(s=>({id:s.id,label:s.label,emoji:s.emoji})):step==='front'?words.map(w=>({id:w,label:w})):step==='back'?BACK_WORDS.map(w=>({id:w,label:w})):null;
 const big=step!=='posture'&&step!=='motion',at=(PICKS as readonly string[]).indexOf(step);
 return <div className="solo-run" data-solo-run={game.id} data-step={step}>
  <SoloDots total={PICKS.length+1} now={at<0?PICKS.length:at}/>
  <SoloStage step={step} cue={step==='together'?name:step==='alone'?`${name}, 너 혼자!`:TEXT[step].cue} note={step==='back'?`${v.front} …`:undefined}>
   {big&&<DropFigure key={`${v.speed}-${step==='alone'}`} still={still} motion={mixMove(posture,motion??'sway')} hold={step==='alone'} pace={pace} face={step==='alone'?'wink':undefined} title="내가 만든 동작을 하는 물방울"/>}
  </SoloStage>
  {items&&<SoloAnswers key={step} ask={TEXT[step as Pick].cue} quiet items={items} onPick={choose}/>}
 </div>;
}
