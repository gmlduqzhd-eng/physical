import {Suspense,lazy} from 'react';
import {useLocation} from 'react-router-dom';
import {awakeRule} from './awakeRoutes';
import {useWakeLock} from './useWakeLock';

// 오늘 시작해 아직 마치지 않은 수업이 있을 때만 켜 둔다(계획을 고를 때와 마친 뒤에는 꺼져도 된다).
// 수업 상태 묶음은 커서 '오늘 수업'에서만 받는다. 못 받아도 수업 화면은 그대로 보여야 하므로 조용히 넘어간다.
const TodayAwake=lazy(()=>import('./todayLessonStore').then(({useTodayRun})=>({default:function TodayAwake(){
 const run=useTodayRun();
 useWakeLock(!!run&&run.finishedAt===undefined);
 return null;
}}),()=>({default:()=>null})));

/** 손대지 않고 켜 두는 수업 화면에서 화면이 꺼지지 않게 한다. App에 한 번만 두어, 수업 화면끼리 옮겨도 끊기지 않는다. */
export function KeepAwake(){
 const rule=awakeRule(useLocation().pathname);
 useWakeLock(rule==='on');
 return rule==='lesson'?<Suspense fallback={null}><TodayAwake/></Suspense>:null;
}
