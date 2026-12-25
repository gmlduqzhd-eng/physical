/**
 * 서버에 '종료를 잊은 방 닫기'(20261225090000 SQL)를 적용했는지. 적용은 선생님이 직접 하므로 배포와 때가 다르다.
 * 적용을 확인한 뒤에만 true로 바꾼다. 그전에는 개인정보 안내가 아직 없는 기능을 약속하게 된다.
 */
export const ROOM_AUTO_CLOSE_APPLIED = false;

/** 개인정보 안내의 수업방 보관 문장. */
export function roomRetentionNotice(applied: boolean = ROOM_AUTO_CLOSE_APPLIED): string {
  const ended = '종료한 수업방과 모둠 결과는 7일 보관 후 매시간 정리 작업에서 삭제되며 소유 교사나 관리자는 즉시 삭제할 수 있습니다.';
  return ended + (applied
    ? ' ‘수업 종료’를 누르지 않은 수업방도 마지막으로 쓴 뒤 24시간(준비만 하고 시작하지 않은 방은 14일)이 지나면 저절로 종료되고, 그때부터 7일 뒤에 삭제됩니다. 소유자가 없는 예전 방은 저절로 종료하거나 삭제하지 않습니다. 한 기기가 점수를 지나치게 자주 보내지 못하게 하려고, 보낸 횟수와 점수 합계를 학생 연결마다 하루 정도 보관합니다.'
    : ' ‘수업 종료’를 누르지 않은 수업방은 저절로 삭제되지 않으므로 수업이 끝나면 꼭 종료해 주세요.');
}

export type ManagedRoom = { id: string; name: string; status: string; deleteAfter: string | null; legacy: boolean; owned: boolean; autoCloseAt?: string | null };

/** '내 수업 정리' 목록의 보관 안내. 서버가 autoCloseAt을 줄 때만 저절로 종료된다고 말한다. */
export function roomKeepText(room: ManagedRoom, now = Date.now()): string {
  if (room.deleteAfter) return `삭제 기준 ${new Date(room.deleteAfter).toLocaleString('ko-KR')}`;
  if (room.legacy) return '소유자 없는 이전 방 · 자동 삭제 제외';
  const closing = room.autoCloseAt ? Date.parse(room.autoCloseAt) : NaN;
  if (room.status === 'finished' || !Number.isFinite(closing)) return '수업 종료 후 7일 보관';
  // 선생님이 앱을 쓰는 동안에는 서버가 닫기를 미루므로 시각이 이미 지났을 수 있다.
  if (closing <= now) return '오래 쓰지 않아 곧 저절로 종료돼요 · 종료 후 7일 보관';
  return `쓰지 않으면 ${new Date(closing).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}쯤 저절로 종료돼요 · 종료 후 7일 보관`;
}
