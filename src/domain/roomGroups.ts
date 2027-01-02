import type {RoomGroup} from './types';

/**
 * 서버에서 읽은 모둠 줄을 화면이 믿고 쓸 수 있는 모양으로 고른다.
 * 미션·배지·모둠 상태 칸은 학생 기기가 적는 자리라, 글이나 숫자처럼 엉뚱한 값이 들어오면 선생님 화면과 TV 점수판이 멈출 수 있다.
 * 모양이 틀린 칸은 빈 것으로 본다. 서버의 값은 바꾸지 않는다.
 */
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const names=(v:unknown):string[]=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==='string'&&x.length<=200))]:[];
const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;
function cleanStats(v:unknown):Record<string,unknown>{
 if(!isRecord(v))return {};
 const out:Record<string,unknown>={...v};
 if('guided_reflections' in v)out.guided_reflections=isRecord(v.guided_reflections)?Object.fromEntries(Object.entries(v.guided_reflections).filter(([,choice])=>typeof choice==='string')):{};
 if('found_treasures' in v)out.found_treasures=names(v.found_treasures);
 for(const key of ['laps','items_bought'])if(key in v)out[key]=count(v[key]);
 return out;
}
export function cleanRoomGroup(row:RoomGroup):RoomGroup{
 const raw=row as unknown as Record<string,unknown>;
 return {...row,group_name:typeof raw.group_name==='string'?raw.group_name:'',avatar:typeof raw.avatar==='string'?raw.avatar:'',score:count(raw.score),
  completed_missions:names(raw.completed_missions),badges:names(raw.badges),stats:cleanStats(raw.stats),...(raw.pending_missions===undefined?{}:{pending_missions:names(raw.pending_missions)})};
}
export const cleanRoomGroups=(rows:readonly RoomGroup[]|null|undefined):RoomGroup[]=>(rows??[]).map(cleanRoomGroup);
