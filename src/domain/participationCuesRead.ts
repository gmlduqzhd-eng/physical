/**
 * 활동 화면이 주소에 붙은 참여 안내를 읽는 부분. 모든 활동 화면이 쓰므로 가볍게 둔다
 * (검사 도구 zod는 준비실에서 안내를 만들 때만 받는다). 조건은 participationCues.ts의 형식과 같아야 한다.
 */
export interface ParticipationCues { activityId: string; mission: string; roles: string; waiting: string }

// Four bounded strings can expand to nine URL characters per Korean character.
// Keep a finite parsing limit that also admits every value the schema accepts.
export const MAX_PARTICIPATION_HASH_LENGTH = 4096;

const KEYS = ['activityId', 'mission', 'roles', 'waiting'] as const;
const cue = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= 100 && !/[\r\n]/.test(text) ? text : null;
};

/** 형식에 맞으면 다듬은 안내, 아니면 null. 모르는 칸이 하나라도 있으면 받지 않는다. */
export function parseParticipationCues(value: unknown): ParticipationCues | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (Object.keys(item).some(key => !(KEYS as readonly string[]).includes(key))) return null;
  const { activityId } = item, mission = cue(item.mission), roles = cue(item.roles), waiting = cue(item.waiting);
  if (typeof activityId !== 'string' || activityId.length < 1 || activityId.length > 100 || !mission || !roles || !waiting) return null;
  return { activityId, mission, roles, waiting };
}

export function readParticipationCues(hash: string, activityId: string): ParticipationCues | null {
  if (hash.length > MAX_PARTICIPATION_HASH_LENGTH) return null;
  try {
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    if ([...params.keys()].length !== 1) return null; // params.size는 Safari 17·Chrome 113부터 있다.
    const raw = params.get('participation');
    if (!raw) return null;
    const cues = parseParticipationCues(JSON.parse(raw));
    return cues?.activityId === activityId ? cues : null;
  } catch {
    return null;
  }
}
