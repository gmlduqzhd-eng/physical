import {currentClassId} from '../../application/classRosterStore';
import {useClassTwist,writeClassTwist} from '../../application/classTwistStore';
import {reflectChoices} from '../../domain/classTwist';
import type {TodayRun} from '../../domain/todayLesson';

/**
 * 수업 끝 돌아보기: 다음 시간 첫 판에 붙일 판 규칙을 반이 하나 고른다. 오늘 본게임이 판 규칙이 있는 대표 게임일 때만 나온다.
 * 누르면 바로 적고, 다른 카드를 누르면 바뀌고, 고른 카드를 다시 누르면 지운다. 고르지 않아도 수업은 끝낼 수 있다.
 */
export function TwistPicker({run}:{run:TodayRun}){
 const cls=run.cls??currentClassId(),pick=useClassTwist(cls),choice=reflectChoices(run);
 if(!choice)return null;
 // 이 수업에서 고른 것만 눌린 모양이다(지난 시간에 고른 것이 오늘 고른 것처럼 보이지 않게).
 const mine=pick&&!pick.used&&pick.game===choice.game&&pick.at>=run.startedAt?pick.rule:undefined;
 return <section className="today-gear today-twist" aria-labelledby="today-twist-title" data-twist-pick={mine??''}>
  <h2 id="today-twist-title">다음 시간 규칙을 골라요</h2>
  <p>눈을 감고 손을 들어 정해요. 많이 고른 규칙을 누르면 다음 시간 첫 판에 써요.</p>
  <div className="today-choice" role="group" aria-label="다음 시간 규칙">{choice.cards.map(c=><button key={c.id} type="button" aria-pressed={mine===c.id} onClick={()=>writeClassTwist(cls,mine===c.id?null:{game:choice.game,rule:c.id,at:Date.now()})} data-twist-card={c.id}><b>{c.name}</b><span>{c.line}</span></button>)}</div>
 </section>;
}
