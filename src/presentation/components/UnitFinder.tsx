import {useState} from 'react';
import {BOOK_NOTE,TOPIC_NOTE,UNIT_GRADES,unitsOf,type TextbookUnit,type UnitGrade} from '../../data/textbookUnits';
import './UnitFinder.css';

/** 접는 칸 안의 작은 이름은 제목(h)으로 적지 않는다: 이 구역의 이름은 aria-label이 읽어 주고, 화면의 첫 h2는 활동 목록 제목으로 둔다. */
/** 활동 찾기의 '조건' 안에 있는 칸: 학년을 고르면 그 학년 단원이 나오고, 단원을 누르면 이어지는 활동만 남는다. */
export function UnitFinder({chosen,onChoose}:{chosen?:TextbookUnit;onChoose:(id:string)=>void}){
 const [grade,setGrade]=useState<UnitGrade|null>(chosen?.grade??null);
 const units=grade?unitsOf(grade):[],groups=[...new Set(units.map(u=>u.group))];
 return <section className="unit-finder" aria-label="교과서 단원" data-unit-finder><p className="unit-finder-name"><span aria-hidden="true">📚</span> 교과서 단원</p>
   <div className="chips" role="group" aria-label="학년 고르기">{UNIT_GRADES.map(g=><button key={g} type="button" aria-pressed={grade===g} onClick={()=>setGrade(g)} data-unit-grade={g}>{g}학년</button>)}</div>
   {grade===null?<p className="unit-finder-note">학년을 먼저 골라요.</p>:<>
    {groups.map(group=><section key={group} aria-label={`${grade}학년 ${group}`}><p className="unit-finder-name">{group}</p>
     <div className="chips">{units.filter(u=>u.group===group).map(u=><button key={u.id} type="button" aria-pressed={chosen?.id===u.id} onClick={()=>onChoose(u.id)} data-unit={u.id}>{u.name}</button>)}</div></section>)}
    <p className="unit-finder-note">{grade<=2?BOOK_NOTE:TOPIC_NOTE}</p></>}
 </section>;
}
