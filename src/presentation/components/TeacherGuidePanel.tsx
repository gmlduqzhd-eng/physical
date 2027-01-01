import type {GameDef} from '../../domain/gamesData';
import {teacherGuide} from '../../domain/teacherGuide';
import {LOW_STANDARD_NOTE} from '../../data/lowGradeStandards';
import {SheetLink} from './SheetLink';
import {worksheetsFor} from '../../domain/worksheets';
import {NO_STANDARD_NOTE} from '../../domain/reviewedStandards';
import {activityEvaluation,evaluationLevels} from '../../domain/featuredEvaluation';

/** 활동 카드의 '선생님 안내': 발문, 활용 팁, 교육과정 연결. 추천 기준은 접어 두고 '원문 확인' 안내를 한 번만 적는다. */
export function TeacherGuidePanel({game}:{game:GameDef}){
 const guide=teacherGuide(game),evaluation=activityEvaluation(game.type);
 const sheets=worksheetsFor(game.type);
 const questions=guide.questions.filter(q=>q!==guide.closing?.question);
 const fromData=guide.standards.filter(s=>s.source==='data'),suggested=guide.standards.filter(s=>s.source==='suggested'),none=guide.standards.filter(s=>s.source==='none');
 return <section className="teacher-guide" aria-label={`${game.name} 선생님 안내`}>
  <h3>📘 선생님 안내</h3>
  {guide.closing&&<dl className="teacher-guide-closing" data-closing><div><dt>마무리 질문</dt><dd>{guide.closing.question}</dd></div><div><dt>볼 것</dt><dd>{guide.closing.look}</dd></div></dl>}
  {questions.length>0&&<><h4>더 물어볼 것</h4><ol>{questions.map(q=><li key={q}>{q}</li>)}</ol></>}
  {guide.tips.length>0&&<><h4>활용 팁</h4><ul>{guide.tips.map(t=><li key={t}>{t}</li>)}</ul></>}
  {sheets.length>0&&<><h4>함께 쓰는 활동지</h4><ul>{sheets.map(w=><li key={w.id}><SheetLink id={w.id}>🖨️ {w.title}</SheetLink></li>)}</ul></>}
  <h4>교육과정 연결</h4>
  <ul>
   {guide.lowGradeTheme&&<li><strong>1~2학년군</strong> · 즐거운 생활 연계 주제: {guide.lowGradeTheme} <small>(1~2학년군은 체육 교과가 따로 없어요)</small>{guide.lowStandard&&<span className="teacher-guide-low" data-low-standard={guide.lowStandard.code}>{guide.lowStandard.code} {guide.lowStandard.text} <small>({LOW_STANDARD_NOTE})</small></span>}</li>}
   {fromData.map(s=><li key={s.grade}><strong>{s.grade}</strong> · {s.standards.map(x=>`${x.code} ${x.text}`).join(' ')} <small>{suggested.length?'(활동 자료)':'(활동 자료 · 수업 전 원문 확인)'}</small></li>)}
   {none.length>0&&<li><strong>{none.map(s=>s.grade).join(' · ')}</strong> · {NO_STANDARD_NOTE}</li>}
  </ul>
  {evaluation&&<details className="teacher-guide-suggested teacher-guide-evaluation"><summary>평가 문장 보기 · 본 모습에 맞게 고쳐 쓰기</summary>
   <ul>{evaluationLevels(evaluation).map(([name,text])=><li key={name}><strong>{name}</strong> · {text}</li>)}</ul>
   <p><strong>학생이 스스로 답하기</strong></p><ul>{evaluation.self.map(q=><li key={q}>{q}</li>)}</ul></details>}
  {suggested.length>0&&<details className="teacher-guide-suggested"><summary>추천 성취기준 보기 · 수업 전 원문 확인</summary><ul>{suggested.map(s=><li key={s.grade}><strong>{s.grade}</strong> · {s.standards.map(x=>`${x.code} ${x.text}`).join(' ')}</li>)}</ul></details>}
 </section>;
}
