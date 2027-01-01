import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {COURSE_PACKS,courseMinutes,coursesIn} from '../domain/courses/index';
import {placeLabels,SCREEN} from '../domain/glossary';
import {useDoneActivities} from '../application/doneActivities';
import './CoursesPage.css';

const RETURN=`returnTo=${encodeURIComponent('/hub/courses')}`;

/** 단계별 활동(/hub/courses): 3~6학년이 단계를 밟으며 15분 넘게 이어 하는 활동 모음. */
export function CoursesPage(){
 const {isDone}=useDoneActivities();
 return <FlowShell back="/hub" backLabel={SCREEN.hub} className="courses-page">
  <section className="courses-head"><h1><span aria-hidden="true">👣</span> {SCREEN.courses}</h1><p>3~6학년이 한 가지를 15분 넘게 이어서 해요. 화면이 단계마다 할 말과 시간을 보여 줘요.</p></section>
  {COURSE_PACKS.map(p=><section key={p.id} id={p.id} className="courses-pack" aria-labelledby={`courses-${p.id}`}>
   <h2 id={`courses-${p.id}`}><span aria-hidden="true">{p.emoji}</span> {p.label}</h2><p>{p.hint}</p>
   <ul>{coursesIn(p.id).map(c=><li key={c.id}><Link to={`/play/${c.id}?${RETURN}`} data-course-card={c.id}>
    <span className="courses-emoji" aria-hidden="true">{c.emoji}</span><strong>{c.name}</strong><span>{c.goal}</span>
    <small>{courseMinutes(c)}분 · {c.grades.length===1?'5~6학년 · ':''}{c.people} · {placeLabels(c.spaces).join('·')}{isDone(c.id)&&' · ✓ 해 봤어요'}</small></Link></li>)}</ul></section>)}
 </FlowShell>;
}
