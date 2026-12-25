import { useState } from 'react';
import { orderedSituations, type QuickSituationId } from '../../domain/quickSituations';
import './QuickPicks.css';

/** 상황 단추 한 줄: 누르면 아래 활동 목록이 그 상황에 맞는 것만 남고, 다시 누르면 풀린다. 맨 끝은 지금 목록에서 하나 뽑기. */
export function QuickPicks({ chosen, onChoose, onDraw }: { chosen: QuickSituationId | null; onChoose: (id: QuickSituationId | null) => void; onDraw?: () => void }) {
  // 이맘때 상황(겨울엔 '추운 날', 장마철엔 '비 오는 날', 3·9월엔 '학기 초')을 맨 앞에 둔다.
  const [situations] = useState(() => orderedSituations(new Date().getMonth() + 1));
  return <div className="quick-picks" role="group" aria-label="상황 고르기">
    {situations.map(s => <button key={s.id} type="button" aria-pressed={chosen === s.id} data-quick-situation={s.id} onClick={() => onChoose(chosen === s.id ? null : s.id)}><span aria-hidden="true">{s.emoji}</span> {s.label}</button>)}
    {onDraw && <button type="button" className="quick-picks-draw" onClick={onDraw} data-draw-one><span aria-hidden="true">🎲</span> 하나 뽑기</button>}
  </div>;
}
