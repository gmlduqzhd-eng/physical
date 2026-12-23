/**
 * 하는 중에도 보여 줄 바닥 지도.
 * 시작 화면에서만 보이던 지도(번호 칸·막힌 칸)를 진행 화면에서 다시 쓴다. 신호가 번호로 나오는데 그 번호가
 * 바닥 어디인지는 지도에만 있어서다. 어느 칸이 지금인지는 화면에 나오는 신호 글에서 읽는다(신호와 지도가 어긋나지 않게).
 */
import type {QuestRound} from './movementQuests.js';
import {closedIsland} from './extendedMovementQuests.js';

export type QuestMapState='now'|'blocked'|'done'|'path'|'plain';
export interface QuestMapCell {/** 바닥에 놓은 번호(1부터). */n:number;state:QuestMapState;/** 색만으로 알리지 않게 칸에 함께 적는 말. */word:string}
export interface QuestMapView {cols:number;rows:number;now?:number;/** 가장 크게 쓸 말: '4번', 섬 놀이는 '4번 섬'. */ spot?:string;cells:QuestMapCell[];/** 읽기 도구가 한 번에 읽을 지도 설명. 신호가 바뀔 때만 바뀐다. */label:string}

/** 신호 글에서 가야 할 번호: '1번 친구 → 3번 섬으로 걷기'는 3, '4번 · 보급품 집기'는 4. 갈 칸이 없는 신호는 undefined. */
export function cueSpot(cue:string):number|undefined{const m=/→ (\d)번/.exec(cue)??/^(\d)번/.exec(cue);return m?Number(m[1]):undefined;}

const SHAPES:Readonly<Record<string,{cols:number;rows:number;start?:number;end?:number;/** 놀이 규칙에서 쓰는 이름 그대로. */ unit?:string;shut?:string;went?:string}>>={
 zigzag:{cols:3,rows:3,start:7,end:3},
 'open-space-tactician':{cols:3,rows:3,start:7,end:3},
 'space-occupier':{cols:3,rows:2,unit:'번 섬',shut:'닫힘',went:'친구 있음'},
 jump:{cols:3,rows:1,start:1,unit:'번 섬'},
};
/** 진행 화면에 지도가 있는 신체 미션. */
export const QUEST_MAP_IDS=Object.keys(SHAPES);

/** cueIndex는 0부터(출발 전 카운트다운은 -1). 지도가 필요 없는 미션·다른 놀이 방법(variant)은 null. */
export function questMapView(gameId:string,round:number,plan:Pick<QuestRound,'cues'|'blocked'>,cueIndex:number,variant=false):QuestMapView|null{
 const shape=variant?undefined:SHAPES[gameId];if(!shape)return null;
 const route=plan.cues.map(cueSpot),blocked=gameId==='space-occupier'?closedIsland(round):plan.blocked===undefined?undefined:plan.blocked+1;
 const {unit='번',shut='막힘',went:wentWord='지나옴'}=shape;
 const step=cueIndex<0?-1:cueIndex%plan.cues.length;
 // 출발 전에는 서 있을 칸을, 하는 중에는 지금 신호의 칸을 지금 칸으로 둔다.
 const now=step<0?shape.start:route[step],done=new Set(route.slice(0,Math.max(0,step))),path=new Set(route);
 const cells=Array.from({length:shape.cols*shape.rows},(_,i):QuestMapCell=>{
  const n=i+1,state:QuestMapState=n===now?'now':n===blocked?'blocked':done.has(n)?'done':path.has(n)?'path':'plain';
  const place=n===shape.start?'출발':n===shape.end?'도착':'';
  return {n,state,word:state==='blocked'?`${n}번 ${shut}`:state==='now'?(step<0?'여기서 출발':'지금 여기'):state==='done'?`✓ ${place||wentWord}`:place||(state==='path'?'갈 곳':'')};
 });
 const went=[...done].filter(n=>n!==undefined&&n!==now);
 const label=['바닥 지도',now===undefined?'':step<0?`${now}${unit}에서 출발해요`:`지금 ${now}${unit}이에요`,blocked===undefined?'':`${blocked}${unit}은 ${shut==='닫힘'?'닫혔어요':'막혔어요'}`,went.length?`${wentWord==='지나옴'?'지나온 곳':'친구가 있는 곳'} ${went.map(n=>`${n}번`).join(', ')}`:''].filter(Boolean).join('. ');
 return {cols:shape.cols,rows:shape.rows,...(now===undefined?{}:{now,spot:`${now}${unit}`}),cells,label};
}
