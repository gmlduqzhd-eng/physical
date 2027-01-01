import {useEffect,useState} from 'react';
import {TOWER_MAX,TOWER_SECONDS,TOWER_TURNS,bestLine} from '../../../domain/solo/records';
import {addBest} from '../../../domain/solo/book';
import {changeBook,readBook} from '../../../application/soloBookStore';
import {sfxPop,sfxTap,sfxTimed} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloStage} from './SoloBits';
import {useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

/** 종이컵 탑: 30초 동안 한 발로 서서 쌓고, 몇 층인지 스스로 세어 적는다. 발을 바꿔 한 번 더. */
export function TowerGame({game,paused,still,say,finish}:SoloEngineProps){
 const [turn,setTurn]=useState(0),[left,setLeft]=useState<number|null>(null),[cups,setCups]=useState(0),[log,setLog]=useState<number[]>([]);
 const t=TOWER_TURNS[turn],move=turn?'oneLegOther':'oneLeg',step=left===null?'ready':left>0?'stack':'count';
 const line=step==='ready'?`${t.cue}. 준비되면 시작을 눌러 줘!`:step==='count'?'그만! 몇 층인지 세어 봐.':'';
 useEffect(()=>{if(line)say(line,{after:true});},[line,say]);
 useAfter(step==='stack'?`${turn}-${left}`:null,1000,()=>{const next=left!-1;if(next===0)sfxTimed('end');else if(next<=3)sfxTimed('tick');setLeft(next);},paused);
 const save=()=>{
  const next=[...log,cups];sfxTap();
  if(turn+1<TOWER_TURNS.length){setLog(next);setCups(0);setLeft(null);setTurn(turn+1);return;}
  const top=Math.max(...next),before=readBook().best[game.id];changeBook(b=>addBest(b,game.id,top,'high'));
  finish({headline:`가장 높은 탑은 ${top}층이에요!`,complete:true,note:bestLine(top,before,'high',n=>`${n}층`),metrics:Object.fromEntries(TOWER_TURNS.map((x,i)=>[x.label,`${next[i]}층`]))});
 };
 return <div className="solo-run" data-solo-run={game.id} data-round={turn} data-step={step}>
  <SoloStage step={`${turn}-${step}`} cue={step==='ready'?t.cue:step==='stack'?'쌓아요!':'몇 층이에요?'} note={step==='stack'?`${left}초`:undefined}><DropFigure still={still} move={step==='count'?'look':move} hold={step==='stack'} title={`${t.cue} 시범을 보이는 물방울`}/></SoloStage>
  {step==='ready'&&<button type="button" className="solo-go" onClick={()=>{sfxTimed('start');setLeft(TOWER_SECONDS);}} data-tower-start>▶ {TOWER_SECONDS}초 시작</button>}
  {step==='count'&&<><div className="solo-stepper" role="group" aria-label="탑의 층수"><button type="button" onClick={()=>{sfxPop();setCups(Math.max(0,cups-1));}} disabled={cups===0} aria-label="한 층 빼기">－</button><output aria-live="polite">{cups}층</output><button type="button" onClick={()=>{sfxPop();setCups(Math.min(TOWER_MAX,cups+1));}} disabled={cups===TOWER_MAX} aria-label="한 층 더하기" data-tower-more>＋</button></div><button type="button" className="solo-go" onClick={save} data-tower-save>이만큼 쌓았어요</button></>}
 </div>;
}
