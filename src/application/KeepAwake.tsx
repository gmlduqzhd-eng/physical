import {Suspense,lazy} from 'react';
import {useLocation} from 'react-router-dom';
import {awakeRule} from './awakeRoutes';
import {useNow} from './useNow';
import {useWakeLock} from './useWakeLock';

/** 이만큼 아무 일도 없으면 마치지 않은 수업이어도 놓는다. 조금 길어진 정리운동이나 돌아보기에서는 꺼지지 않게 넉넉히 둔다. */
const IDLE_MS=60*60000;
// 오늘 시작해 아직 마치지 않은 수업이 있을 때만 켜 둔다(계획을 고를 때와 마친 뒤, 날짜가 바뀐 뒤에는 꺼져도 된다).
// 띄워 둔 채로는 아무것도 바뀌지 않으므로 1분마다 다시 본다. 단계를 넘기거나 '이어 하기'를 누르면 다시 켜 둔다.
// 수업 상태 묶음은 커서 '오늘 수업'에서만 받는다. 못 받아도 수업 화면은 그대로 보여야 하므로 조용히 넘어간다.
const TodayAwake=lazy(()=>Promise.all([import('./todayLessonStore'),import('../domain/todayLesson')]).then(([{useTodayRun},{lastActiveAt}])=>({default:function TodayAwake(){
 const now=useNow(60000),run=useTodayRun();
 useWakeLock(!!run&&run.finishedAt===undefined&&now-lastActiveAt(run,now)<=IDLE_MS);
 return null;
}}),()=>({default:()=>null})));

/** 손대지 않고 켜 두는 수업 화면에서 화면이 꺼지지 않게 한다. App에 한 번만 두어, 수업 화면끼리 옮겨도 끊기지 않는다. */
export function KeepAwake(){
 const rule=awakeRule(useLocation().pathname);
 useWakeLock(rule==='on');
 return rule==='lesson'?<Suspense fallback={null}><TodayAwake/></Suspense>:null;
}
