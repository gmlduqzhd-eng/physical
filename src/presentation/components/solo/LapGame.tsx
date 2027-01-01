import {useEffect,useRef,useState} from 'react';
import {LAP_DROPS,LAP_TURNS,bestLine} from '../../../domain/solo/records';
import {addBest} from '../../../domain/solo/book';
import {changeBook,readBook} from '../../../application/soloBookStore';
import {sfxPop,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloStage} from './SoloBits';
import type {SoloEngineProps} from './engine';

/** 이보다 빨리 누르면 잘못 누른 것으로 본다. */
const TOO_SOON=2500;
const ASK='몇 번 떨어뜨렸나요?';
const sayDrops=(n:number)=>n===0?'한 번도 안 떨어뜨리기':`${n}번${n>7?' 넘게':''} 떨어뜨리기`;
/** 손등 위 지우개: 한 바퀴를 돌고 와서 누른다. 견주는 것은 빠르기가 아니라 떨어뜨린 횟수다. */
export function LapGame({game,paused,still,say,finish}:SoloEngineProps){
 const [turn,setTurn]=useState(0),[step,setStep]=useState<'ready'|'walk'|'ask'>('ready'),[laps,setLaps]=useState<{ms:number;drops:number}[]>([]);
 const from=useRef(0),spent=useRef(0),t=LAP_TURNS[turn],walking=step==='walk'&&!paused;
 const line=step==='ready'?`${t.cue}. 준비되면 출발을 눌러 줘!`:step==='ask'?ASK:'천천히, 살금살금!';
 useEffect(()=>{say(line,{after:true});},[line,say]);
 // 멈춘 동안은 걸은 시간에 넣지 않는다.
 useEffect(()=>{if(!walking)return;from.current=performance.now();return()=>{spent.current+=performance.now()-from.current;};},[walking]);
 const arrive=()=>{if(spent.current+performance.now()-from.current<TOO_SOON)return;sfxTimed('end');setStep('ask');};
 const answer=(id:string)=>{
  const next=[...laps,{ms:spent.current,drops:Number(id)}];sfxPop();spent.current=0;
  if(turn+1<LAP_TURNS.length){setLaps(next);setTurn(turn+1);setStep('ready');return;}
  const drops=next.reduce((a,b)=>a+b.drops,0),before=readBook().best[game.id];changeBook(b=>addBest(b,game.id,drops,'low'));
  finish({headline:drops===0?'지우개가 한 번도 안 떨어졌어요!':'두 바퀴를 모두 돌았어요!',complete:true,note:bestLine(drops,before,'low',sayDrops),
   metrics:Object.fromEntries(LAP_TURNS.map((x,i)=>[x.label,`${next[i].drops===4?'4번 넘게':`${next[i].drops}번`} 떨어뜨림 · ${Math.round(next[i].ms/1000)}초`]))});
 };
 return <div className="solo-run" data-solo-run={game.id} data-round={turn} data-step={step}>
  <SoloStage step={`${turn}-${step}`} cue={step==='ready'?t.cue:step==='walk'?'방을 한 바퀴 걸어요':'잘 돌아왔어요!'}><DropFigure still={still} move={step==='ready'?'bagHand':step==='walk'?'slowWalk':'cheer'} title="손등에 지우개를 올린 물방울"/></SoloStage>
  {step==='ready'&&<button type="button" className="solo-go" onClick={()=>{sfxTimed('start');setStep('walk');}} data-lap-start>▶ 출발</button>}
  {step==='walk'&&<button type="button" className="solo-go" onClick={arrive} data-lap-end>🏁 돌아왔어요</button>}
  {step==='ask'&&<SoloAnswers ask={ASK} items={LAP_DROPS.map(d=>({id:String(d.n),label:d.label}))} onPick={answer}/>}
 </div>;
}
