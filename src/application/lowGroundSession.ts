import {isRecord,readJsonStorage,writeStorage} from './browserStorage';

/**
 * 저학년 놀이터에서 고른 것: 준비물 없이 · 안 해 본 놀이 먼저 · 방금 뽑은 놀이 · 마지막에 연 카드.
 * 놀이를 하고 돌아왔을 때 보던 모습 그대로 두려는 것이라 이 탭에만 둔다. 학생 정보는 없다.
 */
const KEY='physical_low_ground_v1';
/** 어디 있는 카드를 열었는지: 놀이 묶음 · 뽑은 놀이 · 때에 맞는 놀이(때 번호). */
export type CardPlace='pack'|'pick'|`time:${string}`;
export interface OpenedCard {id:string;from:CardPlace;/** 그때 화면의 방문 번호(location.key). 브라우저 뒤로 가기로 같은 화면에 돌아왔는지 안다. */key:string}
export interface LowGround {noGear:boolean;undoneFirst:boolean;picked:string|null;opened:OpenedCard|null}
export const EMPTY_GROUND:LowGround={noGear:false,undoneFirst:false,picked:null,opened:null};

const text=(v:unknown):v is string=>typeof v==='string'&&/^[\w:-]{1,80}$/.test(v);
const place=(v:unknown):v is CardPlace=>text(v)&&(v==='pack'||v==='pick'||/^time:[\w-]+$/.test(v));
export function parseLowGround(raw:unknown):LowGround{
 if(!isRecord(raw))return EMPTY_GROUND;
 const o=raw.opened;
 return {noGear:raw.noGear===true,undoneFirst:raw.undoneFirst===true,picked:text(raw.picked)?raw.picked:null,
  opened:isRecord(o)&&text(o.id)&&place(o.from)&&text(o.key)?{id:o.id,from:o.from,key:o.key}:null};
}
export const loadLowGround=()=>parseLowGround(readJsonStorage(KEY,'session'));
export function saveLowGround(change:Partial<LowGround>){writeStorage(KEY,JSON.stringify({...loadLowGround(),...change}),'session');}

/**
 * 놀이에서 막 돌아왔으면 그때 연 카드. 놀이 화면의 단추로 왔으면 state.lowCard, 브라우저 뒤로 가기면 같은 방문 번호로 안다.
 * 홈에서 새로 들어온 때에는 null(맨 위부터 보여 준다).
 */
export function returnedCard(opened:OpenedCard|null,location:{key:string;state:unknown},pop:boolean):OpenedCard|null{
 // 돌아온 화면에서 다른 카드를 또 열고 뒤로 왔을 때는, 그 방문에 남은 예전 state보다 마지막에 연 카드가 맞다.
 if(pop&&opened?.key===location.key)return opened;
 const id=isRecord(location.state)&&text(location.state.lowCard)?location.state.lowCard:null;
 return id?opened?.id===id?opened:{id,from:'pack',key:location.key}:null;
}
