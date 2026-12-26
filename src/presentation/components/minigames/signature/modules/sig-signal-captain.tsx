/* eslint-disable react-refresh/only-export-components -- 모듈 파일은 화면 부품 묶음(SignatureModule)을 내보낸다. */
import {CARD_EVERY,SIGNAL_CARDS,cardFor,playCards,type RuleCard} from '../../../../../domain/signature/sig-signal-captain';
import {reversed,type FunState} from '../../../../../domain/funLoop';
import type {SignatureModule,SignatureModuleProps} from '../moduleTypes';

/** 카드 줄: 연습 판은 출동 카드 하나, 본게임은 이번 판에 나올 네 장과 거꾸로 카드. 아직 안 나온 카드는 null('?')이다. */
export function railCards({phase,cueIndex,seed,phaseCues}:Pick<FunState,'phase'|'cueIndex'|'seed'|'phaseCues'>):(RuleCard|null)[]{
 if(phase==='tutorial')return [SIGNAL_CARDS[0],null,null,null,null];
 // 마지막 승부에서는 본게임에서 실제로 나온 데까지만 보여 준다(일찍 넘어왔으면 못 본 카드는 그대로 '?').
 const seen=phase==='climax'?Math.ceil((phaseCues.play??0)/CARD_EVERY):Math.floor(cueIndex/CARD_EVERY)+1;
 return [...playCards(seed).map((c,i)=>i<seen?c:null),phase==='climax'?SIGNAL_CARDS[4]:null];
}
/** 신호 대장: 지금 쓰는 규칙 카드를 카드 줄로 보여 준다. */
function CardRail({state,seated,cue}:SignatureModuleProps){
 if(state.phase!=='tutorial'&&state.phase!=='play'&&state.phase!=='climax')return null;
 const now=cardFor({phase:state.phase,index:state.cueIndex,seed:state.seed}),rule=seated?now.seatedRule:now.rule;
 // 신호 아래에 이미 규칙이 보이면 다시 쓰지 않는다. 답이 열려도 이 줄은 그대로 둔다: 함정에서만 나타나면 그 자체가 답이 된다.
 const show=cue.answered?reversed(state):cue.sub!==rule;
 return <div className="sig-cards">
  <ol aria-label="규칙 카드">{railCards(state).map((c,i)=>c?<li key={i} data-now={c.id===now.id||undefined}><span aria-hidden="true">{c.icon}</span>{c.title.replace(' 카드','')}</li>
   :<li key={i} data-hidden="true"><span aria-hidden="true">?</span><span className="sr-only">아직 안 나온 카드</span></li>)}</ol>
  {show&&<p><b>지금 규칙</b> {rule}</p>}
 </div>;
}
const signalCaptainModule:SignatureModule={Panel:CardRail};
export default signalCaptainModule;
