// 혼자 하는 놀이 하나를 가짜 시계 위에서 시작부터 끝까지 해 보는 가짜 학생(r196-solo-*가 함께 쓴다). 화면에 나온 것만 보고 누른다.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {stage,type Node} from './stage-for-test';
import {SOLO_PLAY_BY_ID} from '../src/domain/solo/index';
import type {SoloOutcome} from '../src/domain/solo/types';

const DIR='src/presentation/components/solo/';
const engines=readFileSync(`${DIR}soloEngines.ts`,'utf8');
export const engineOf=(id:string)=>new RegExp(`'${id}':(\\w+)`).exec(engines)?.[1];
export interface Seen {step:string;cue:string;node:Node;nodes:Node[];ms:number}
export type Mind=(seen:Seen,items:readonly {id:string;label:string}[])=>string|null;
/** mind: 대답 단추가 나오면 무엇을 누를지. press: 그 밖의 단추(숫자판·멈춤 단추)를 누를지. */
export function playThrough(id:string,mind:Mind,press?:(seen:Seen)=>Node|null,{every=100,limit=400_000}={}){
 const game=SOLO_PLAY_BY_ID.get(id),name=engineOf(id);assert(game,id);assert(name,`${id} 진행 화면`);assert(existsSync(`${DIR}${name}.tsx`));
 const said:string[]=[],steps:string[]=[],cues:string[]=[];let outcome:SoloOutcome|null=null,times=0;
 const s=stage(`${DIR}${name}.tsx`,name!,{game,paused:false,still:false,say:(t:string)=>{said.push(t);return true;},finish:(o:SoloOutcome)=>{outcome=o;times++;}});
 const look=():Seen=>{const nodes=s.nodes(),node=nodes.find(n=>'data-solo-run' in n.props)!;return {nodes,node,step:String(node.props['data-step']??''),cue:String(nodes.find(n=>'cue' in n.props)?.props.cue??''),ms:s.now()};};
 const from=s.now();
 while(!outcome&&s.now()-from<limit){
  const seen=look();if(steps.at(-1)!==seen.step)steps.push(seen.step);if(cues.at(-1)!==seen.cue)cues.push(seen.cue);
  const ask=seen.nodes.find(n=>Array.isArray(n.props.items)&&'onPick' in n.props);
  if(ask){const pickId=mind(seen,ask.props.items as never);if(pickId!==null){(ask.props.onPick as (x:string)=>void)(pickId);s.flush();}}
  else{const b=press?.(seen);if(b){(b.props.onClick as ()=>void)();s.flush();}}
  s.run(every);
 }
 const seconds=Math.round((s.now()-from)/1000);s.run(20_000);
 assert(outcome,`${id}: 끝나지 않는다 (${steps.slice(-5).join(' → ')})`);assert.equal(times,1,`${id}: 결과는 한 번만`);
 return {outcome:outcome as SoloOutcome,said,steps,cues,seconds};
}
export const buttonWith=(seen:Seen,attr:string,value?:unknown)=>seen.nodes.find(n=>n.type==='button'&&attr in n.props&&(value===undefined||n.props[attr]===value))??null;
