import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useTodayRun} from '../../application/todayLessonStore';
import {newPlayId,recordPlay,useClassProgress} from '../../application/classProgressStore';
import {useNow} from '../../application/useNow';
import {currentStage,isStageGame,mainClockText,mainEnough,stageRounds} from '../../domain/todayLesson';
import {ClassFeedbackSlot} from './ClassFeedbackSlot';
import {roundIdea} from '../../domain/todayMains';
import {LessonMainMore} from './LessonMainMore';
import {useReportLessonActivity} from './todayLessonActivity';
import '../TodayLesson.css';

/**
 * 수업 화면(/hub/screen)에서 하는 '오늘 수업' 본게임: 지금 몇 분째인지 보여 주고, 한 판이 끝나면 기록한다.
 * 대표 게임처럼 기록한 뒤에는 반응·다른 본게임·한 판 더·오늘 수업으로를 한자리에 둔다. 수업 중이 아니면 보이지 않는다.
 */
export function LessonRound({gameId}:{gameId:string}){
 const navigate=useNavigate(),run=useTodayRun(),progress=useClassProgress(),now=useNow(15000);
 const [recorded,setRecorded]=useState<string|null>(null); // 방금 기록한 판 id
 const titleRef=useRef<HTMLHeadingElement>(null),clockRef=useRef<HTMLParagraphElement>(null),again=useRef(false);
 const stage=run?currentStage(run):undefined,on=!!run&&stage?.kind==='main'&&isStageGame(run,gameId);
 const rounds=on?stageRounds(run,progress.plays):0;
 // 이번 본게임 단계에서 이 활동을 몇 판 했는지로 다음 판에 바꿔 볼 것을 고른다(다른 본게임을 한 판은 세지 않는다).
 const mine=on?progress.plays.filter(x=>x.id===gameId&&x.at>=run.stageStartedAt).length:0,played=mine>0,idea=on?roundIdea(gameId,mine+1):undefined;
 // 이 활동을 한 판도 기록하지 않고 막대의 '했어요 · 다음 단계'를 누르면 한 판으로 기록하고 넘어간다(건너뛰기는 기록하지 않는다).
 useReportLessonActivity(on?{gameId,phase:recorded?'recorded':'ready',...(played?{}:{record:()=>recordPlay(gameId,Date.now(),newPlayId())})}:null);
 // 기록하면 누른 단추가 사라지므로 초점과 화면을 결과로 옮긴다(휴대폰에서는 결과가 점수판 아래에 있어, 맨 위로 올리면 결과가 안 보인다).
 // '한 판 더'는 시계가 있는 맨 위로 가되 초점은 시간 줄로 옮긴다(기록 단추로 옮기면 Enter를 이어 누를 때 하지 않은 판이 기록된다).
 useEffect(()=>{
  if(recorded){titleRef.current?.focus({preventScroll:true});titleRef.current?.closest('section')?.scrollIntoView({block:'start'});}
  else if(again.current){again.current=false;clockRef.current?.focus({preventScroll:true});window.scrollTo(0,0);}
 },[recorded]);
 if(!on)return null;
 const finish=()=>{const id=newPlayId();recordPlay(gameId,Date.now(),id);setRecorded(id);};
 if(!recorded)return <section className="lesson-round" aria-label="오늘 수업 본게임" data-lesson-round="playing">
  <p className="lesson-more-clock" ref={clockRef} tabIndex={-1}>{mainClockText(run,now,rounds)}</p>
  {idea&&<p className="lesson-round-idea" data-round-idea>🔄 <strong>이번 판은 이렇게</strong> · {idea}</p>}
  <button type="button" className="primary" onClick={finish} data-lesson-record>✅ 한 판 끝 · 기록하기</button>
 </section>;
 return <section className="lesson-round" aria-labelledby="lesson-round-title" data-lesson-round="recorded">
  <h2 id="lesson-round-title" ref={titleRef} tabIndex={-1}>🎉 {rounds}판째를 기록했어요</h2>
  <LessonMainMore gameId={gameId}/>
  <ClassFeedbackSlot gameId={gameId} playId={recorded} tone="light" showMap={false}/>
  {/* 다음 단계로 가라고 할 때는 다음 판에 바꿔 볼 것을 함께 권하지 않는다. */}
  {idea&&!mainEnough(run,rounds,now)&&<p className="lesson-round-idea" data-round-idea>🔄 <strong>다음 판은 이렇게</strong> · {idea}</p>}
  <div className="lesson-round-row"><button type="button" onClick={()=>{again.current=true;setRecorded(null);}} data-lesson-again>🔁 한 판 더</button><button type="button" className="primary" onClick={()=>navigate('/today')} data-lesson-back>오늘 수업으로</button></div>
 </section>;
}
