import {Link} from 'react-router-dom';

/** 이용 안내는 선생님용과 학생용 두 가지뿐이다. 두 화면 맨 위에 같은 줄을 둔다. */
export function GuideSwitch({now}:{now:'teacher'|'student'}){
 return <nav className="guide-switch" aria-label="누구를 위한 안내인지 고르기">
  <Link to="/manual" aria-current={now==='teacher'?'page':undefined} data-guide-for="teacher">🧑‍🏫 선생님용</Link>
  <Link to="/manual/student" aria-current={now==='student'?'page':undefined} data-guide-for="student">🙂 학생용</Link>
 </nav>;
}
