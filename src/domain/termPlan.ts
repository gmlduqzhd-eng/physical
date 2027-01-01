/**
 * 학기 계획: 학년과 학기를 고르면 교과서 단원(textbookUnits)을 한 학기 시간에 고르게 나눈다.
 * 첫 시간은 안전 약속, 마지막 시간은 돌아보기로 비워 둔다. 출판사와 학교마다 차례가 달라, 선생님이 차례를 바꾸고 단원을 빼거나 더한다.
 * 이름이나 기록은 담지 않는다. 반마다 이 기기에만 저장한다.
 */
import {AVAILABLE_GAMES} from './gamesData';
import {TEXTBOOK_UNITS,UNIT_GRADES,unitsOf,type TextbookUnit,type UnitGrade} from '../data/textbookUnits';

export type Term=1|2;
export const TERM_WEEKS=17;
export const TERM_HOURS=[1,2,3] as const;
export type TermHours=typeof TERM_HOURS[number];
export interface TermChoice {grade:UnitGrade;term:Term;hours:TermHours;/** 학년-학기마다 고친 단원 차례. 안 고친 학기는 없다. */orders:Readonly<Record<string,readonly string[]>>}
export const DEFAULT_TERM:TermChoice={grade:4,term:1,hours:3,orders:{}};
const keyOf=(grade:UnitGrade,term:Term)=>`${grade}-${term}`;
const AREAS=['운동','스포츠','표현'] as const;

/** 처음 차례. 1~2학년은 그 학기의 주제책, 3~6학년은 영역마다 반씩 나눠 번갈아 놓는다. 시설이 꼭 필요한 단원은 빼 두고 직접 더하게 한다. */
export function defaultTermUnits(grade:UnitGrade,term:Term):string[]{
 const units=unitsOf(grade);
 if(grade<=2)return units.filter(u=>u.group===`${term}학기`).map(u=>u.id);
 const lanes=AREAS.map(a=>{const all=units.filter(u=>u.group===a&&!u.prep),half=Math.ceil(all.length/2);return term===1?all.slice(0,half):all.slice(half);});
 return Array.from({length:Math.max(...lanes.map(l=>l.length))},(_,i)=>lanes.flatMap(l=>l[i]?[l[i].id]:[])).flat();
}
export const termUnitIds=(c:TermChoice):readonly string[]=>c.orders[keyOf(c.grade,c.term)]??defaultTermUnits(c.grade,c.term);
export const isEdited=(c:TermChoice)=>Object.hasOwn(c.orders,keyOf(c.grade,c.term));
export const withUnits=(c:TermChoice,ids:readonly string[]):TermChoice=>({...c,orders:{...c.orders,[keyOf(c.grade,c.term)]:ids}});
export function resetUnits(c:TermChoice):TermChoice{const orders={...c.orders};delete orders[keyOf(c.grade,c.term)];return {...c,orders};}
/** 단원을 한 칸 옮긴다. */
export function moveUnit(ids:readonly string[],index:number,by:-1|1):string[]{const next=[...ids],to=index+by;if(to<0||to>=next.length)return next;[next[index],next[to]]=[next[to],next[index]];return next;}
/** 아직 계획에 없는 그 학년의 단원(1~2학년은 다른 학기의 주제책도). */
export const spareUnits=(c:TermChoice):TextbookUnit[]=>{const used=new Set(termUnitIds(c));return unitsOf(c.grade).filter(u=>!used.has(u.id));};

export interface TermRow {kind:'start'|'unit'|'end';unit?:TextbookUnit;lessons:number;/** 몇 번째 시간부터 몇 번째까지. */from:number;to:number;weeks:readonly [number,number]}
export function termRows(c:TermChoice):TermRow[]{
 const total=TERM_WEEKS*c.hours,units=termUnitIds(c).map(id=>TEXTBOOK_UNITS.find(u=>u.id===id)).filter((u):u is TextbookUnit=>!!u);
 const week=(n:number)=>Math.ceil(n/c.hours),rows:TermRow[]=[];let at=1;
 const add=(kind:TermRow['kind'],lessons:number,unit?:TextbookUnit)=>{if(lessons<1)return;rows.push({kind,...(unit?{unit}:{}),lessons,from:at,to:at+lessons-1,weeks:[week(at),week(at+lessons-1)]});at+=lessons;};
 add('start',1);
 const room=total-2,each=units.length?Math.floor(room/units.length):0,extra=units.length?room%units.length:0;
 units.forEach((u,i)=>add('unit',each+(i<extra?1:0),u));
 add('end',units.length?1:total-1);
 return rows;
}
const NAMES=new Map(AVAILABLE_GAMES.map(g=>[g.type,g.name]));
/** 단원에서 앞에 적힌 활동 이름. */
export const unitGameNames=(u:TextbookUnit,n=3)=>u.ids.flatMap(id=>NAMES.get(id)??[]).slice(0,n);
export const weeksText=([a,b]:readonly [number,number])=>a===b?`${a}주`:`${a}~${b}주`;
/** 학기 마지막 시간에 다시 볼 질문. */
export const termQuestions=(grade:UnitGrade):readonly string[]=>grade<=2
 ?['이번 학기에 가장 즐거웠던 놀이는 무엇인가요?','친구와 함께해서 더 좋았던 때는 언제인가요?','다음 학기에 또 하고 싶은 놀이는 무엇인가요?']
 :['학기 처음과 견주어 달라진 움직임 하나는 무엇인가요? 무엇이 도움이 됐나요?','함께한 친구나 상대에게 배운 것은 무엇인가요?','다음 학기까지 혼자서도 이어 갈 움직임은 무엇인가요?'];

/** 저장된 값을 읽는다. 모르는 학년·학기·단원은 버린다. */
export function parseTermChoice(raw:unknown):TermChoice{
 if(!raw||typeof raw!=='object')return DEFAULT_TERM;
 const r=raw as Record<string,unknown>,grade=UNIT_GRADES.find(g=>g===r.grade)??DEFAULT_TERM.grade,term:Term=r.term===2?2:1,hours=TERM_HOURS.find(h=>h===r.hours)??DEFAULT_TERM.hours;
 const orders:Record<string,readonly string[]>={};
 if(r.orders&&typeof r.orders==='object')for(const g of UNIT_GRADES)for(const t of [1,2] as const){
  const key=keyOf(g,t),list=(r.orders as Record<string,unknown>)[key];if(!Array.isArray(list))continue;
  const own=new Set(unitsOf(g).map(u=>u.id));orders[key]=[...new Set(list.filter((id):id is string=>typeof id==='string'&&own.has(id)))];
 }
 return {grade,term,hours,orders};
}
