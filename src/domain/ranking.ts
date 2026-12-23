/**
 * 모둠 순위. 점수가 같으면 등수도 같고, 다음 등수는 그만큼 건너뛴다(1등, 1등, 3등).
 * TV 시상대·학생 폰·선생님 리모컨이 모두 이 계산을 쓴다. 화면마다 다른 등수가 나오지 않게 한다.
 */
export interface RankedGroup<T> {group:T;score:number;rank:number;/** 같은 등수인 모둠이 더 있다 */ tied:boolean}
export interface PodiumPlace<T> {rank:number;score:number;groups:T[]}
type Scored={score:number;group_name?:string};
const scoreOf=(group:Scored)=>Number.isFinite(group.score)?group.score:0;

export function rankGroups<T extends Scored>(groups:readonly T[]):RankedGroup<T>[]{
 const sorted=[...groups].sort((a,b)=>scoreOf(b)-scoreOf(a)||(a.group_name??'').localeCompare(b.group_name??'','ko',{numeric:true}));
 return sorted.map(group=>{
  const score=scoreOf(group);
  return {group,score,rank:1+sorted.filter(other=>scoreOf(other)>score).length,tied:sorted.filter(other=>scoreOf(other)===score).length>1};
 });
}
/** 점수를 얻은 모둠이 하나라도 있는지. 없으면 등수 대신 '모두 함께했어요'를 보여 준다. */
export const anyoneScored=(groups:readonly Scored[])=>groups.some(group=>scoreOf(group)>0);
/** 시상대에 오르는 1~3등 칸. 같은 등수는 한 칸에 함께 오른다. 아무도 점수가 없으면 빈 배열. */
export function podiumPlaces<T extends Scored>(groups:readonly T[]):PodiumPlace<T>[]{
 if(!anyoneScored(groups))return [];
 const places:PodiumPlace<T>[]=[];
 for(const {group,score,rank} of rankGroups(groups)){
  if(rank>3)break;
  const last=places.at(-1);
  if(last?.rank===rank)last.groups.push(group);else places.push({rank,score,groups:[group]});
 }
 return places;
}
/** 혼자 앞선 모둠이 새로 바뀌었으면 그 모둠. 동점이 되었거나 처음 점수를 얻은 때는 알리지 않는다. */
export function newLeader<T extends Scored&{id:string}>(before:readonly {id:string;score:number}[],now:readonly T[]):T|null{
 const leaders=<G extends Scored&{id:string}>(list:readonly G[])=>anyoneScored(list)?rankGroups(list).filter(item=>item.rank===1).map(item=>item.group):[];
 const was=leaders(before),is=leaders(now);
 return was.length&&is.length===1&&!was.some(group=>group.id===is[0].id)?is[0]:null;
}
