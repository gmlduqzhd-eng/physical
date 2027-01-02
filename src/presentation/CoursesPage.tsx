import {KeepTogether} from './components/KeepTogether';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {usePackFold} from '../application/usePackFold';
import {PackFold} from './components/PackFold';
import {COURSE_PACKS,courseMinutes,coursesIn} from '../domain/courses/index';
import {THINK_PACKS,THINK_PLAYS,thinkMinutes} from '../domain/think/index';
import {placeLabels,SCREEN} from '../domain/glossary';
import {useDoneActivities} from '../application/doneActivities';
import {readStorage,removeStorage,writeStorage} from '../application/browserStorage';
import './CoursesPage.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/courses')}`;
/** 휴대폰에서 마지막에 연 활동. 마치고 돌아오면 그 갈래를 펴 둔다(이 탭에서만). */
const LAST='physical_courses_last';
const THINK={id:'think',emoji:'🤔',label:'생각 놀이',hint:'10분 안쪽이에요. 장면을 보고 답을 골라 움직인 다음, 몸으로 해 봐요.'};
const packOf=(activity:string|null)=>COURSE_PACKS.find(p=>coursesIn(p.id).some(c=>c.id===activity))?.id??(THINK_PLAYS.some(p=>p.id===activity)?THINK.id:undefined);

/** 갈래 하나(접는 모양은 PackFold). */
function Pack({pack,count,fold,start,children}:{pack:{id:string;emoji:string;label:string;hint:string};count:number;fold:boolean;start:boolean;children:ReactNode}){
 return <PackFold id={pack.id} titleId={`courses-${pack.id}`} className="courses-pack" title={<><span aria-hidden="true">{pack.emoji}</span> {pack.label}</>} count={`${count}개`} fold={fold} start={start} data-courses-fold={fold?pack.id:undefined}><p>{pack.hint}</p>{children}</PackFold>;
}

/** 단계별 활동(/hub/courses): 3~6학년이 단계를 밟으며 15분 넘게 이어 하는 활동 모음. */
export function CoursesPage(){
 const {isDone}=useDoneActivities();
 const fold=usePackFold();
 const hash=useLocation().hash.slice(1);
 const [last]=useState(()=>readStorage(LAST,'session'));
 const first=packOf(last)??hash;
 const keep=(id:string)=>()=>{writeStorage(LAST,id,'session');};
 // 접힌 화면으로 들어올 때 한 번만, 마지막에 연 활동이나 주소가 가리키는 갈래가 보이는 자리로 간다(기기를 돌릴 때는 움직이지 않는다).
 const placed=useRef(false);
 useEffect(()=>{if(placed.current)return;placed.current=true;removeStorage(LAST,'session');if(!fold)return;const spot=(last&&document.querySelector(`[data-courses-id="${CSS.escape(last)}"]`))||(hash&&document.getElementById(hash));if(spot)spot.scrollIntoView({block:spot.tagName==='LI'?'center':'start'});},[fold,hash,last]);
 return <FlowShell back="/hub" backLabel={SCREEN.hub} className="courses-page">
  <section className="courses-head"><h1 className="sky-head"><span aria-hidden="true">👣</span> {SCREEN.courses}</h1><p>3~6학년이 한 가지를 15분 넘게 이어서 해요. 화면이 단계마다 할 말과 시간을 보여 줘요.</p>
   {!fold&&<nav className="courses-toc" aria-label="갈래로 바로 가기">{[...COURSE_PACKS,THINK].map(p=><a key={p.id} href={`#${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</a>)}</nav>}</section>
  {COURSE_PACKS.map(p=><Pack key={p.id} pack={p} count={coursesIn(p.id).length} fold={fold} start={first===p.id}>
   <ul>{coursesIn(p.id).map(c=><li key={c.id} data-courses-id={c.id}><Link to={`/play/${c.id}?${RETURN}`} data-course-card={c.id} onClick={keep(c.id)}>
    <span className="courses-emoji" aria-hidden="true">{c.emoji}</span><strong><KeepTogether>{c.name}</KeepTogether></strong><span><KeepTogether>{c.goal}</KeepTogether></span>
    <small>{courseMinutes(c)}분 · {c.grades.length===1?'5~6학년 · ':''}{c.people} · <KeepTogether>{placeLabels(c.spaces).join('·')}</KeepTogether>{isDone(c.id)&&' · ✓ 해 봤어요'}</small></Link></li>)}</ul></Pack>)}
  <Pack pack={THINK} count={THINK_PLAYS.length} fold={fold} start={first===THINK.id}>
   <ul>{THINK_PACKS.flatMap(k=>THINK_PLAYS.filter(p=>p.pack===k.id)).map(p=><li key={p.id} data-courses-id={p.id}><Link to={`/play/${p.id}?${RETURN}`} data-think-card={p.id} onClick={keep(p.id)}>
    <span className="courses-emoji" aria-hidden="true">{p.emoji}</span><strong><KeepTogether>{p.name}</KeepTogether></strong><span><KeepTogether>{p.goal}</KeepTogether></span>
    <small>{thinkMinutes(p)}분 · {p.grades.length===2?'':p.grades[0]==='3~4학년군'?'3~4학년 · ':'5~6학년 · '}반 전체{isDone(p.id)&&' · ✓ 해 봤어요'}</small></Link></li>)}</ul></Pack>
 </FlowShell>;
}
