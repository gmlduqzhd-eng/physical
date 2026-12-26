import {useNavigate} from 'react-router-dom';
import {useClassProgress} from '../../../application/classProgressStore';
import {useNow} from '../../../application/useNow';
import {lowExtraPlay,type TodayRun} from '../../../domain/todayLesson';

/**
 * 1~2학년 수업의 돌아보기에서 시간이 넉넉히 남았을 때만 보이는 작은 단추(큰 단추는 그대로 '수업 끝내기').
 * 수업 계획은 바꾸지 않고 놀이 하나를 연다. 놀이에서 나오면 다시 돌아보기다.
 */
export function LowExtraPlay({run}:{run:TodayRun}){
 const navigate=useNavigate(),progress=useClassProgress(),now=useNow(15000);
 const play=lowExtraPlay(run,progress.plays,now);
 if(!play)return null;
 return <div className="today-row"><button type="button" className="today-secondary" onClick={()=>navigate(`/play/${play.id}?${new URLSearchParams({returnTo:'/today'}).toString()}`)} data-low-extra={play.id}>놀이 하나 더 · <span aria-hidden="true">{play.emoji}</span> {play.name}</button></div>;
}
