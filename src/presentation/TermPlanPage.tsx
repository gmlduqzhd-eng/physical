import {useState} from 'react';
import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {ClassSwitcher} from './components/ClassSwitcher';
import {ExportMenu} from './components/ExportMenu';
import {SaveFailed} from './components/SaveFailed';
import {SheetLink} from './components/SheetLink';
import {useClassRoster} from '../application/classRosterStore';
import {readJsonStorage,writeStorage} from '../application/browserStorage';
import {useStorageWatch} from '../application/storageSync';
import type {ExportTable} from '../application/documentExport';
import {classStorageKey,currentClass} from '../domain/classRoster';
import {SCREEN} from '../domain/glossary';
import {PREP_NOTE,UNIT_GRADES} from '../data/textbookUnits';
import {TERM_HOURS,TERM_WEEKS,isEdited,moveUnit,parseTermChoice,resetUnits,spareUnits,termQuestions,termRows,termUnitIds,unitGameNames,weeksText,withUnits,type TermChoice,type TermRow} from '../domain/termPlan';
import './TodayLesson.css';
import './WeekPlanPage.css';
import './TermPlanPage.css';

const BASE='physical_term_plan_v1';
const START='첫 시간: 안전 약속과 모둠 정하기',END='마지막 시간: 한 학기 돌아보기';
const rowTitle=(r:TermRow)=>r.unit?`${r.unit.name}`:r.kind==='start'?START:END;

/** 학기 계획(/week/term): 교과서 단원을 한 학기 주마다 나눠 놓는다. 고친 차례는 반마다 이 기기에 저장된다. */
export function TermPlanPage(){const roster=useClassRoster();return <TermPlanOf key={roster.current} classId={roster.current} className={currentClass(roster).name}/>;}
function TermPlanOf({classId,className}:{classId:string;className:string}){
 const key=classStorageKey(BASE,classId),read=()=>parseTermChoice(readJsonStorage(key));
 const [choice,setChoice]=useState<TermChoice>(read),[said,setSaid]=useState('');
 useStorageWatch(key,()=>setChoice(read()));
 const save=(next:TermChoice,text='')=>{writeStorage(key,JSON.stringify({v:1,...next}));setChoice(next);setSaid(text);};
 // 옮기거나 뺀 뒤에도 키보드 자리를 잃지 않게: 끝에 닿아 꺼진 단추면 반대쪽 단추로, 뺀 줄이면 다음 줄로, 없으면 제목으로.
 const focusRow=(unitId:string|undefined,act:string)=>window.requestAnimationFrame(()=>{const row=unitId?document.querySelector(`[data-term-row="${unitId}"]`):null;(row?.querySelector<HTMLElement>(`[data-term-act="${act}"]:not(:disabled)`)??row?.querySelector<HTMLElement>('[data-term-act]:not(:disabled)')??document.getElementById('term-title'))?.focus();});
 const move=(unit:{id:string;name:string},at:number,by:-1|1)=>{save(withUnits(choice,moveUnit(ids,at,by)),`${unit.name}, ${at+1+by}번째로 옮겼어요.`);focusRow(unit.id,by<0?'up':'down');};
 const drop=(unit:{id:string;name:string},at:number)=>{save(withUnits(choice,ids.filter(id=>id!==unit.id)),`${unit.name}, 계획에서 뺐어요.`);focusRow(ids[at+1]??ids[at-1],'drop');};
 const ids=termUnitIds(choice),rows=termRows(choice),spare=spareUnits(choice),questions=termQuestions(choice.grade),title=`${choice.grade}학년 ${choice.term}학기 ${choice.grade>2?'체육':'놀이'} 계획`;
 const table=():ExportTable=>({title:`${className} ${title}`,fileBase:'학기계획',meta:[['반',className],['한 학기',`${TERM_WEEKS}주 · 한 주 ${choice.hours}시간`],...questions.map((q,i):[string,string]=>[`학기 말 질문 ${i+1}`,q])],
  headers:['주','시간','영역','단원','할 만한 활동'],rows:rows.map(r=>[weeksText(r.weeks),`${r.lessons}시간`,r.unit&&choice.grade>2?r.unit.group:'',rowTitle(r),r.unit?unitGameNames(r.unit).join(', '):''])});
 const choose=<T extends string|number>(label:string,list:readonly T[],now:T,text:(v:T)=>string,pick:(v:T)=>void)=><div className="today-choice" role="group" aria-label={label}>{list.map(v=><button key={v} type="button" aria-pressed={now===v} onClick={()=>pick(v)}>{text(v)}</button>)}</div>;
 return <FlowShell utilities back="/week" backLabel={SCREEN.week} className="today-page week-page term-page">
  <section className="today-card week-card" aria-labelledby="term-title">
   <h1 id="term-title" className="sky-head" tabIndex={-1}>{SCREEN.term}</h1>
   <p className="week-now">{title}</p>
   <p className="week-print-meta"><b>{className} {title}</b> {TERM_WEEKS}주 · 한 주 {choice.hours}시간</p>
   <ClassSwitcher manage={false}/>
   <SaveFailed keys={[key]} what="학기 계획을">이 창을 닫으면 바꾼 차례가 사라져요. ‘인쇄하기’로 남겨 두거나 다시 저장해 주세요.</SaveFailed>
   <div className="today-quick" role="group" aria-label="학년과 학기">
    {choose('학년',UNIT_GRADES,choice.grade,g=>`${g}학년`,grade=>save({...choice,grade}))}
    {choose('학기',[1,2] as const,choice.term,t=>`${t}학기`,term=>save({...choice,term}))}
    {choose('한 주 시간',TERM_HOURS,choice.hours,h=>`한 주 ${h}시간`,hours=>save({...choice,hours}))}
   </div>
   <ol className="week-list term-list" aria-label="학기 차례">{rows.map(r=>{const at=r.unit?ids.indexOf(r.unit.id):-1;return <li key={r.unit?.id??r.kind} className="week-lesson" data-term-row={r.unit?.id??r.kind}>
    <div className="week-lesson-head"><strong>{weeksText(r.weeks)}</strong><span className="week-reason">{r.lessons}시간</span>{r.unit&&choice.grade>2&&<span>{r.unit.group}</span>}</div>
    <p className="week-main">{rowTitle(r)}</p>
    {r.unit&&<><p className="week-sub">{unitGameNames(r.unit).join(' · ')}</p>{r.unit.prep&&<p className="week-sub">{PREP_NOTE}</p>}
     <div className="term-actions"><Link className="today-secondary week-open" to={`/hub?unit=${r.unit.id}&returnTo=%2Fweek%2Fterm`}>활동 모두 보기&nbsp;→</Link>
      <span><button type="button" disabled={at<=0} aria-label={`${r.unit.name} 앞으로 옮기기`} data-term-act="up" onClick={()=>move(r.unit!,at,-1)}>▲</button><button type="button" disabled={at>=ids.length-1} aria-label={`${r.unit.name} 뒤로 옮기기`} data-term-act="down" onClick={()=>move(r.unit!,at,1)}>▼</button><button type="button" aria-label={`${r.unit.name} 빼기`} data-term-act="drop" onClick={()=>drop(r.unit!,at)}>빼기</button></span></div></>}
    {r.kind==='end'&&<ul className="term-questions" aria-label="학기 말에 다시 볼 질문">{questions.map(q=><li key={q}>{q}</li>)}</ul>}
   </li>;})}</ol>
   <p className="sr-only" role="status">{said}</p>
   {spare.length>0&&<details className="today-settings term-spare"><summary>단원 더 넣기 <small>{spare.length}개</small></summary><div className="today-choice">{spare.map(u=><button key={u.id} type="button" onClick={()=>save(withUnits(choice,[...ids,u.id]),`${u.name}, 맨 뒤에 넣었어요.`)}>＋ {u.name}{u.prep&&' (시설 필요)'}{choice.grade<=2&&` (${u.group})`}</button>)}</div></details>}
   <div className="today-row"><button type="button" className="today-secondary" onClick={()=>window.print()} data-term-print>🖨 인쇄하기</button>{choice.grade>2&&<SheetLink className="today-secondary week-open" id="ws-term-look">🖨️ 학기 돌아보기 활동지</SheetLink>}{isEdited(choice)&&<button type="button" className="today-ghost" onClick={()=>save(resetUnits(choice),'처음 차례로 되돌렸어요.')} data-term-reset>처음 차례로</button>}</div>
   <ExportMenu table={table}/>
   <p className="today-plan-note">교과서 단원 이름만 참고해 고르게 나눈 초안이에요. 시간 수와 차례는 학교 교육과정에 맞춰 고쳐 쓰세요.</p>
  </section>
 </FlowShell>;
}
