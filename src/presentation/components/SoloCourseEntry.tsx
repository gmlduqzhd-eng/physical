import {useState} from 'react';
import {Link} from 'react-router-dom';
import {readSoloLog} from '../../application/soloStampsStore';
import {localDay,stampedOn} from '../../domain/soloStamps';
import {SoloStampCard} from './SoloStampCard';

/** 혼자 할 활동 목록 맨 위: 무엇을 할지 모르겠으면 이것 하나만 누르면 되는 오늘의 5분 코스 입구. */
export function SoloCourseEntry(){
 const [log]=useState(readSoloLog);
 const done=stampedOn(log,localDay());
 return <section className="solo-entry" aria-labelledby="solo-entry-title" data-solo-entry>
  <div className="solo-entry-text">
   <h2 id="solo-entry-title">{done?'✅ 오늘 코스를 마쳤어요':'뭘 할지 모르겠다면, 이것 하나!'}</h2>
   <p>준비운동 1분 → 오늘의 미션 → 숨 고르기. 순서대로 누르기만 하면 5분이면 끝나요.</p>
   <Link className="solo-entry-btn" to="/solo/today" data-solo-course-link>{done?'🔁 오늘의 코스 한 번 더':'▶ 오늘의 5분 코스 시작'}</Link>
  </div>
  <SoloStampCard log={log} compact/>
 </section>;
}
