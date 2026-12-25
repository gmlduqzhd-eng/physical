import { supabase, ensureClassroomUser } from './supabase';
import type { ScoreSaveResult } from '../application/syncQueueLogic';

export const ScoreRepository = {
  /** 같은 점수 제출을 다시 보낼 때는 같은 actionId를 넘겨야 서버가 한 번만 반영한다. */
  async saveScoreAction(id: string, amount: number, actionId?: string, activityId = 'classroom-extra'): Promise<ScoreSaveResult> {
    await ensureClassroomUser().catch(() => {});
    // 오로지 RPC 호출에만 의존하여 동시성(Race Condition)을 방지합니다.
    const { data, error, status } = await supabase.rpc('submit_classroom_score', {
      row_id: id,
      amount,
      action_id: actionId || crypto.randomUUID(),
      activity_id: activityId,
    });
    
    if (error) {
      console.error('Score save failed:', error.code);
      // 401은 로그인 없이 나간 요청이다(열쇠 시간이 지난 뒤 새로 받는 동안). 참여가 끝났다는 답이 아니므로 점수를 버리지 않는다.
      if (status === 401) return 'retry';
      // 너무 자주 보냈다는 답이다. 버리지 않고 조금 뒤 같은 번호로 다시 보낸다.
      // '게임 점수 확인'을 켠 방은 1분에 3번까지만 받고 네 번째부터 이 글로 거절한다. 1분이 지나면 받으므로 이것도 기다린다.
      if (error.code === 'PT429' || (error.code === '22023' && error.message === 'Submission limit')) return 'wait';
      return error.code === '23503' || error.code === '42501' || error.code === '22023' ? 'obsolete' : 'retry';
    }
    
    if (data?.state === 'pending') return 'pending';
    // 서버가 선생님이 정한 최대 점수까지만 넣었을 때 알려 준다(예전 서버는 이 값을 주지 않는다).
    return data?.capped === true ? 'capped' : 'saved';
  }
};
