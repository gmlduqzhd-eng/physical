import type { GameRoom, RoomGroup } from './types';

/**
 * 서버에 '종료를 잊은 방 닫기'(20261225090000 SQL)를 적용했는지. 적용은 선생님이 직접 하므로 배포와 때가 다르다.
 * false의 문장은 적용하기 전에도 뒤에도 맞는 말이라 그대로 두어도 된다. true의 문장은 시간(24시간·14일)까지
 * 정확히 적으므로 적용을 확인한 뒤에만 true로 바꾸고, 서버를 되돌렸으면 false로 돌려놓는다.
 */
export const ROOM_AUTO_CLOSE_APPLIED = false;

/** 개인정보 안내의 수업방 보관 문장. */
export function roomRetentionNotice(applied: boolean = ROOM_AUTO_CLOSE_APPLIED): string {
  const ended = '종료한 수업방과 모둠 결과는 7일 보관 후 매시간 정리 작업에서 삭제되며 소유 교사나 관리자는 즉시 삭제할 수 있습니다.';
  return ended + (applied
    ? ' ‘수업 종료’를 누르지 않은 수업방도 마지막으로 쓴 뒤 24시간(준비만 하고 시작하지 않은 방은 14일)이 지나면 저절로 종료되고, 그때부터 7일 뒤에 삭제됩니다. 소유자가 없는 예전 방은 저절로 종료하거나 삭제하지 않습니다. 한 기기가 점수를 지나치게 자주 보내지 못하게 하려고, 보낸 횟수와 점수 합계를 학생 연결마다 하루 정도 보관합니다.'
    : ' 수업이 끝나면 꼭 ‘수업 종료’를 눌러 주세요. 누르지 않은 수업방은 더 오래 남아 있을 수 있어요. 오래 쓰지 않은 방은 저절로 종료되고, 그때부터 7일 뒤에 지워질 수도 있어요. 점수를 너무 자주 보내는 기기를 잠깐 쉬게 하려고, 보낸 횟수와 점수 합계를 하루쯤 보관할 수도 있어요.');
}

export type ManagedRoom = { id: string; name: string; status: string; deleteAfter: string | null; legacy: boolean; owned: boolean; autoCloseAt?: string | null };

/** '내 수업 정리' 목록의 보관 안내. 서버가 autoCloseAt을 줄 때만 저절로 종료된다고 말한다. */
export function roomKeepText(room: ManagedRoom, now = Date.now()): string {
  // 종료했다가 다시 연 방에도 예전 삭제 시각이 남아 있다. 열려 있는 방은 지워지지 않으므로 종료한 방에만 말한다.
  if (room.deleteAfter && room.status === 'finished') return `삭제 기준 ${new Date(room.deleteAfter).toLocaleString('ko-KR')}`;
  if (room.legacy) return '소유자 없는 이전 방 · 자동 삭제 제외';
  const closing = room.autoCloseAt ? Date.parse(room.autoCloseAt) : NaN;
  // 새 규칙을 넣기 전의 서버는 다시 종료해도 처음 종료한 때부터 7일을 센다.
  if (room.deleteAfter && !Number.isFinite(closing)) return `다시 연 방 · 종료하면 ${new Date(room.deleteAfter).toLocaleString('ko-KR')}부터 지워질 수 있어요`;
  if (room.status === 'finished' || !Number.isFinite(closing)) return '수업 종료 후 7일 보관';
  // 선생님이 앱을 쓰는 동안에는 서버가 닫기를 미루므로 시각이 이미 지났을 수 있다.
  if (closing <= now) return '오래 쓰지 않아 곧 저절로 종료돼요 · 종료 후 7일 보관';
  return `쓰지 않으면 ${new Date(closing).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}쯤 저절로 종료돼요 · 종료 후 7일 보관`;
}

const DAY = 86400000;
type RoomTimes = Pick<GameRoom, 'status' | 'created_at' | 'started_at' | 'finished_at' | 'last_used_at' | 'global_time_modifier' | 'setup_minutes'>;
type GroupUse = Pick<RoomGroup, 'score' | 'updated_at'>;
type LessonRoom = Pick<GameRoom, 'status' | 'started_at' | 'finished_at'>;
const at = (value: string | null | undefined) => (value ? Date.parse(value) : NaN);
/** 종료한 때. 종료했다가 다시 연 방에 남아 있는 예전 시각은 쓰지 않는다. */
const endedAt = (room: LessonRoom) => (room.status === 'finished' ? at(room.finished_at) : NaN);
/**
 * 이 방에서 실제로 수업을 한 가장 늦은 때(시작한 때, 점수가 들어온 모둠). 종료한 뒤에 고친 것은 세지 않는다.
 * 활동 완료는 모둠의 updated_at을 바꾸지 않아 방을 만든 때가 그대로 남으므로, 점수가 없는 모둠은 보지 않는다.
 */
const lastPlayed = (room: LessonRoom, groups: readonly GroupUse[]) => {
  const end = endedAt(room), played = groups.filter(group => group.score).map(group => at(group.updated_at));
  return Math.max(...[at(room.started_at), ...played].filter(time => Number.isFinite(time) && !(time > end)));
};

/**
 * 수업을 한 때(우리 반 기록과 리포트의 날짜). 종료를 잊은 방은 종료 시각이 며칠 뒤로 적힌다.
 * 종료한 날과 마지막으로 놀이한 날이 다르면 놀이한 때를 쓴다. 아직 수업하지 않았으면 null.
 */
export function lessonTime(room: LessonRoom, groups: readonly GroupUse[]): string | null {
  const end = endedAt(room), last = lastPlayed(room, groups);
  if (!Number.isFinite(last)) return Number.isFinite(end) ? room.finished_at! : null;
  return new Date(end).toDateString() === new Date(last).toDateString() ? room.finished_at! : new Date(last).toISOString();
}

/** 준비만 해 둔 방이 언제 저절로 종료되는지. 서버에 새 규칙이 있을 때만 last_used_at이 온다(되돌리면 비워진다). */
export function preparedRoomText(room: RoomTimes, now = Date.now()): string | null {
  const used = at(room.last_used_at);
  if (room.status !== 'waiting' || !Number.isFinite(used)) return null;
  const closing = used + 14 * DAY;
  return closing <= now ? '준비만 하고 14일이 지난 방이에요. 시작하지 않으면 곧 저절로 종료돼요.'
    : `시작하지 않고 두면 ${new Date(closing).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}쯤 저절로 종료돼요. 수업이 더 뒤라면 그때 새로 만들어 주세요.`;
}

/** 저절로 종료된 것으로 보이는 방에만 그 규칙을 말한다(선생님이 오래된 방을 직접 종료했을 수도 있어 규칙만 적는다). */
export function autoClosedText(room: RoomTimes, groups: readonly GroupUse[]): { text: string; renew: boolean } | null {
  const end = endedAt(room);
  if (!room.last_used_at || !Number.isFinite(end)) return null;
  const last = lastPlayed(room, groups);
  if (Number.isFinite(last)) return end - last >= DAY ? { text: '시작한 방은 하루 넘게 쓰지 않으면 저절로 종료돼요. 결과는 종료된 뒤 7일 동안 볼 수 있어요.', renew: false } : null;
  // 직접 종료하면 started_at이 비므로 수업 시계로 가른다. 시계가 준비한 그대로(또는 더 길게)일 때만 시작하지 않은 방이다.
  const unused = Number(room.global_time_modifier) >= (room.setup_minutes ? room.setup_minutes * 60 - 300 : 0);
  return unused && end - at(room.created_at) >= 14 * DAY ? { text: '준비만 하고 14일 넘게 쓰지 않은 방은 저절로 종료돼요. 수업방을 새로 만들고, 학생에게는 새 QR을 보여 주세요.', renew: true } : null;
}
