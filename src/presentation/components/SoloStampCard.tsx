import {CARD_SIZE,stampCard,type SoloLog} from '../../domain/soloStamps';
import './SoloStampCard.css';

/** 7칸 도장 지도와 받은 배지 수. 날짜가 이어지지 않아도 된다. */
export function SoloStampCard({log,compact=false}:{log:SoloLog;compact?:boolean}){
 const card=stampCard(log);
 return <div className={`solo-stamps${compact?' solo-stamps-compact':''}`} data-solo-stamps={card.filled} data-solo-badges={card.badges}>
  <p className="solo-stamps-title"><strong>👣 도장 지도 {card.card>1?`${card.card}번째 `:''}{card.filled}/{CARD_SIZE}</strong>{card.badges>0&&<span className="solo-stamps-badge" data-solo-badge>🏅 배지 {card.badges}개</span>}</p>
  <ol className="solo-stamps-row" aria-label={`도장 ${CARD_SIZE}칸 중 ${card.filled}칸`}>
   {Array.from({length:CARD_SIZE},(_,i)=>{const day=card.days[i];return <li key={i} className={day?'is-stamped':''} aria-label={day?`${i+1}칸 ${day.slice(5).replace('-','월 ')}일`:`${i+1}칸 비어 있음`}>{day?'👣':i+1}</li>;})}
  </ol>
  {!compact&&<p className="solo-stamps-note">{card.filled===CARD_SIZE?'7칸을 다 채웠어요! 다음 코스부터 새 지도가 시작돼요.':'하루에 한 번, 코스를 마치면 도장을 받아요. 날짜가 이어지지 않아도 괜찮아요.'}</p>}
 </div>;
}
