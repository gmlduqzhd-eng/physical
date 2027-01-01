import {useEffect,useState} from 'react';
import {TALES,alarmTimes,type TaleScene} from '../../../domain/solo/tales';
import {pick} from '../../../domain/solo/battles';
import {addEnding} from '../../../domain/solo/book';
import {changeBook} from '../../../application/soloBookStore';
import {sfxChange,sfxCheer,sfxSurprise,sfxTap} from '../../../application/soundEffects';
import {DropFigure} from './DropFigure';
import {SoloAnswers,SoloStage} from './SoloBits';
import {sayMs,useAfter} from './useAfter';
import type {SoloEngineProps} from './engine';

interface Part {alarm:boolean;ms:number}
/** 장면 하나를 '움직이기 → (갑자기 멈추기) → 움직이기'로 나눈다. */
function partsOf(scene:TaleScene,alarmSeconds:number):Part[]{
 const out:Part[]=[];let at=0;
 for(const t of alarmTimes(scene)){out.push({alarm:false,ms:(t-at)*1000},{alarm:true,ms:alarmSeconds*1000});at=t;}
 out.push({alarm:false,ms:(scene.seconds-at)*1000});return out;
}
/** 내가 고르는 모험: 장면마다 물방울과 함께 움직이고, 갈림길에서 그림을 눌러 이야기를 고른다. */
export function TaleGame({game,paused,still,say,finish}:SoloEngineProps){
 const tale=TALES[game.id];
 const enter=(id:string)=>({id,parts:tale.scenes[id]?partsOf(tale.scenes[id],tale.alarm.seconds):[],part:0});
 const [at,setAt]=useState(()=>enter(pick(tale.starts,Math.random))),[seen,setSeen]=useState(0),[path,setPath]=useState<string[]>([]);
 const scene=tale.scenes[at.id],ending=tale.endings[at.id],part=at.parts[at.part],choosing=!!scene&&!part;
 const choices=scene&&typeof scene.next!=='string'?scene.next:null;
 const go=(id:string)=>{setAt(enter(id));setSeen(seen+1);};
 useEffect(()=>{
  if(ending){sfxCheer();say(ending.say,{after:true,long:true});}
  else if(scene)say(scene.say,{long:true,after:true});
 },[at.id,ending,scene,say]);
 const alarm=!!part?.alarm,{say:shout}=tale.alarm;
 useEffect(()=>{if(alarm){sfxSurprise('freeze');say(shout,{priority:true});}},[alarm,at.part,shout,say]);
 useEffect(()=>{if(choosing&&choices)say(`어디로 갈까? ${choices.map(c=>`${c.label}?`).join(' ')}`,{after:true});},[choosing,choices,say]);
 useAfter(part?`${at.id}-${at.part}-${seen}`:null,part?.ms??0,()=>{
  if(at.part+1>=at.parts.length&&scene&&typeof scene.next==='string'){sfxChange();go(scene.next);return;}
  if(part?.alarm)sfxTap();
  setAt({...at,part:at.part+1});
 },paused);
 useAfter(ending?'end':null,ending?sayMs(ending.say,4500):0,()=>{
  const book=changeBook(b=>addEnding(b,game.id,at.id)),found=(book.ends[game.id]??[]).filter(e=>tale.endings[e]).length,all=Object.keys(tale.endings).length;
  finish({headline:ending!.title,say:found===all?'결말을 모두 찾았어! 정말 대단해.':'다음에는 다른 길로 가 볼까?',complete:true,
   metrics:{'찾은 결말':`${all}개 중 ${found}개`,...(path.length?{'고른 길':path.join(' → ')}:{})},note:found===all?`결말 ${all}개를 모두 찾았어요!`:`결말 ${all}개 가운데 ${found}개를 찾았어요. 다른 길도 있어요.`});
 },paused);
 if(ending)return <div className="solo-run" data-solo-run={game.id} data-step="ending" data-scene={at.id}><SoloStage step={at.id} world={tale.world} pics={ending.pics} cue={ending.title}><DropFigure still={still} move={ending.move} title="기뻐하는 물방울"/></SoloStage></div>;
 return <div className="solo-run" data-solo-run={game.id} data-step={choosing?'choose':alarm?'alarm':'move'} data-scene={at.id}>
  <SoloStage step={`${at.id}-${at.part}`} world={tale.world} pics={alarm?[tale.alarm.emoji]:scene.pics} cue={choosing?'어디로 갈까요?':alarm?tale.alarm.cue:scene.cue}>
   <DropFigure still={still} move={alarm?tale.alarm.move:choosing?'look':scene.move} hold={alarm&&tale.alarm.move!=='brace'} face={alarm?'oh':undefined} title={alarm?'멈춰 있는 물방울':`${scene.cue} 시범을 보이는 물방울`}/>
  </SoloStage>
  {choosing&&choices&&<SoloAnswers ask="" items={choices.map(c=>({id:c.to,label:c.label,emoji:c.emoji}))} onPick={id=>{sfxTap();setPath([...path,choices.find(c=>c.to===id)!.label]);go(id);}}/>}
 </div>;
}
