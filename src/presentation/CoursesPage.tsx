import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {COURSE_PACKS,courseMinutes,coursesIn} from '../domain/courses/index';
import {THINK_PACKS,THINK_PLAYS,thinkMinutes} from '../domain/think/index';
import {placeLabels,SCREEN} from '../domain/glossary';
import {useDoneActivities} from '../application/doneActivities';
import './CoursesPage.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/courses')}`;

/** 단계별 활동(/hub/courses): 3~6학년이 단계를 밟으며 15분 넘게 이어 하는 활동 모음. */
export function CoursesPage(){
 const {isDone}=useDoneActivities();
 return <FlowShell back="/hub" backLabel={SCREEN.hub} className="courses-page">
  <section className="courses-head"><h1><span aria-hidden="true">👣</span> {SCREEN.courses}</h1><p>3~6학년이 한 가지를 15분 넘게 이어서 해요. 화면이 단계마다 할 말과 시간을 보여 줘요.</p>
   <nav className="courses-toc" aria-label="갈래로 바로 가기">{[...COURSE_PACKS,{id:'think',emoji:'🤔',label:'생각 놀이'}].map(p=><a key={p.id} href={`#${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</a>)}</nav></section>
  {COURSE_PACKS.map(p=><section key={p.id} id={p.id} className="courses-pack" aria-labelledby={`courses-${p.id}`}>
   <h2 id={`courses-${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</h2><p>{p.hint}</p>
   <ul>{coursesIn(p.id).map(c=><li key={c.id}><Link to={`/play/${c.id}?${RETURN}`} data-course-card={c.id}>
    <span className="courses-emoji" aria-hidden="true">{c.emoji}</span><strong>{c.name}</strong><span>{c.goal}</span>
    <small>{courseMinutes(c)}분 · {c.grades.length===1?'5~6학년 · ':''}{c.people} · {placeLabels(c.spaces).join('·')}{isDone(c.id)&&' · ✓ 해 봤어요'}</small></Link></li>)}</ul></section>)}
  <section id="think" className="courses-pack" aria-labelledby="courses-think"><h2 id="courses-think"><span aria-hidden="true">🤔</span> 생각 놀이</h2><p>10분 안쪽이에요. 장면을 보고 답을 골라 움직인 다음, 몸으로 해 봐요.</p>
   <ul>{THINK_PACKS.flatMap(k=>THINK_PLAYS.filter(p=>p.pack===k.id)).map(p=><li key={p.id}><Link to={`/play/${p.id}?${RETURN}`} data-think-card={p.id}>
    <span className="courses-emoji" aria-hidden="true">{p.emoji}</span><strong>{p.name}</strong><span>{p.goal}</span>
    <small>{thinkMinutes(p)}분 · {p.grades.length===2?'':p.grades[0]==='3~4학년군'?'3~4학년 · ':'5~6학년 · '}반 전체{isDone(p.id)&&' · ✓ 해 봤어요'}</small></Link></li>)}</ul></section>
 </FlowShell>;
}
