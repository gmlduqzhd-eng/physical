import {useEffect,useRef,useState} from 'react';
import {TEN_TRIES,bestLine,tenGap,tenLine} from '../../../domain/solo/records';
import {addBest} from '../../../domain/solo/book';
import {changeBook,readBook} from '../../../application/soloBookStore';
import {sfxPop,sfxSuccess,sfxTimed} from '../../../application/soundEffects';
import type {DropMove} from '../../../domain/solo/types';
import {DropFigure} from './DropFigure';
import {SoloDots,SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

const MOVES:readonly {move:DropMove;cue:string;say:string}[]=[
 {move:'march',cue:'제자리에서 걸어요',say:'제자리에서 걸으면서 세어 봐. 시작!'},{move:'sway',cue:'팔을 흔들흔들',say:'팔을 흔들면서 세어 봐. 시작!'},
 {move:'tiptoe',cue:'까치발로 서요',say:'까치발로 서서 세어 봐. 시작!'},{move:'swim',cue:'헤엄치듯 팔을 저어요',say:'헤엄치듯 팔을 저으면서 세어 봐. 시작!'},
];
/** 너무 이른 누름은 잘못 누른 것으로 본다. 1분이 넘으면 그만 센다. */
const TOO_SOON=2000,TOO_LONG=60000;
/** 마음속 10초: 시계를 숨기고, 10초라고 느낄 때 누른 시간으로만 견준다. */
export function TenGame({game,paused,still,say,finish}:SoloEngineProps){
 const [moves]=useState(()=>[...MOVES].map(m=>({m,at:Math.random()})).sort((a,b)=>a.at-b.at).slice(0,TEN_TRIES).map(x=>x.m));
 const [times,setTimes]=useState<number[]>([]),[step,setStep]=useState<'ready'|'run'|'shown'>('ready'),[again,setAgain]=useState(0);
 const from=useRef(0),now=step==='shown'?times.length-1:times.length,m=moves[now];
 // 세는 동안 멈췄으면 그 판은 처음부터 다시 센다(멈춘 시간을 섞지 않는다).
 if(paused&&step==='run'){setStep('ready');setAgain(again+1);}
 useEffect(()=>{if(step==='ready'&&!paused)say(m.say,{after:true});},[step,now,again,paused,m.say,say]);
 useAfter(step==='ready'?`${now}-${again}`:null,3600,()=>{sfxTimed('start');from.current=performance.now();setStep('run');},paused);
 const stop=(ms:number)=>{const next=[...times,ms];setTimes(next);setStep('shown');if(tenGap(ms)<=1)sfxSuccess();else sfxPop();say(`${(ms/1000).toFixed(1)}초. ${tenLine(ms)}`,{after:true});};
 useAfter(step==='run'?`long-${now}-${again}`:null,TOO_LONG,()=>stop(TOO_LONG),paused);
 const press=()=>{const ms=performance.now()-from.current;if(ms>=TOO_SOON)stop(ms);};
 const next=()=>{
  if(times.length<TEN_TRIES){setStep('ready');return;}
  const near=Math.min(...times.map(tenGap)),before=readBook().best[game.id];changeBook(b=>addBest(b,game.id,near,'low'));
  finish({headline:near===0?'딱 10초를 맞혔어요!':`10초에서 ${near}초 차이까지 갔어요!`,complete:true,note:bestLine(near,before,'low',n=>n===0?'딱 10초':`${n}초 차이`),
   metrics:{'가장 가까운 때':near===0?'딱 10초':`${near}초 차이`,'세 번의 시간':times.map(t=>`${(t/1000).toFixed(1)}초`).join(' · ')}});
 };
 return <div className="solo-run" data-solo-run={game.id} data-round={now} data-step={step}>
  <SoloDots total={TEN_TRIES} now={times.length} marks={times.map(t=>tenGap(t)<=1?'⭐':'✔️')}/>
  <SoloStage step={`${now}-${step}`} cue={step==='shown'?`${(times[now]/1000).toFixed(1)}초`:m.cue} note={step==='shown'?tenLine(times[now]):step==='run'?'마음속으로 10초를 세요':'시계를 숨길게요…'}>
   <DropFigure still={still} move={step==='shown'?(tenGap(times[now])<=1?'cheer':'wave'):m.move} title={`${m.cue} 시범을 보이는 물방울`}/>
  </SoloStage>
  {step==='run'&&<button type="button" className="solo-go" onClick={press} data-ten-stop>✋ 지금 10초!</button>}
  {step==='shown'&&<button type="button" className="solo-go" onClick={next} data-ten-next>{times.length<TEN_TRIES?'한 번 더 세기 ▶':'결과 보기 ▶'}</button>}
 </div>;
}
