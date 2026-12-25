/** 빠른 추천의 상황 단추. 활동 자료를 끌고 오지 않는 가벼운 파일이다(첫 화면이 쓴다). */
import { TERMS } from './glossary';

export const SITUATION_SPACES = [TERMS.classroom, TERMS.gym, TERMS.field] as const;
const [CLASSROOM, GYM] = SITUATION_SPACES;

export type QuickSituationId = 'five' | 'classroom' | 'noprep' | 'big' | 'rain' | 'cold' | 'newterm';
export interface QuickSituation { id: QuickSituationId; label: string; emoji: string; note: string; hub: string }

export const QUICK_SITUATIONS: readonly QuickSituation[] = [
  { id: 'five', label: '5분 남았어요', emoji: '⏱', note: '준비물 없이 5분 안에 끝나는 활동이에요.', hub: '/hub?minutes=5' },
  { id: 'classroom', label: '교실에서', emoji: '🏫', note: '교실에서 할 수 있는 활동이에요.', hub: `/hub?where=${encodeURIComponent(CLASSROOM)}` },
  { id: 'noprep', label: '준비물 없이', emoji: '🙌', note: '준비물 없이 바로 하는 활동이에요.', hub: '/hub?collection=phone' },
  { id: 'big', label: '강당·운동장에서', emoji: '🏟', note: '넓은 곳에서 하는 활동이에요.', hub: `/hub?where=${encodeURIComponent(GYM)}` },
  // 날씨·계절 상황: 밖에 못 나가는 날, 몸이 굳은 날, 서로 낯선 학기 초에 고를 활동.
  { id: 'rain', label: '비 오는 날', emoji: '🌧', note: '교실에서 몸을 움직이는 활동이에요. 앉아서 하는 것도 있어요.', hub: '/hub?situation=rain' },
  { id: 'cold', label: '추운 날 몸 데우기', emoji: '🧣', note: '10분 안에 몸을 데우는 움직임 활동이에요.', hub: '/hub?situation=cold' },
  { id: 'newterm', label: '학기 초 친해지기', emoji: '🤝', note: '짝·모둠이 함께 하며 서로 알아 가는 활동이에요.', hub: '/hub?situation=newterm' },
];

/** 날씨·계절 상황(이맘때 먼저 보여 줄 상황). 12~2월 추운 날, 6~7월 장마, 3월·9월 학기 초. */
export function seasonalSituation(month: number): QuickSituationId | null {
  if (month === 12 || month === 1 || month === 2) return 'cold';
  if (month === 6 || month === 7) return 'rain';
  if (month === 3 || month === 9) return 'newterm';
  return null;
}
/** 상황 단추 순서: 이맘때 상황을 맨 앞에 둔다(month는 1~12). */
export function orderedSituations(month: number): readonly QuickSituation[] {
  const season = seasonalSituation(month);
  if (!season) return QUICK_SITUATIONS;
  return [...QUICK_SITUATIONS.filter(s => s.id === season), ...QUICK_SITUATIONS.filter(s => s.id !== season)];
}
/** 주소의 ?situation= 값이 날씨·계절 상황이면 그 번호(활동 목록이 이 조건으로 거른다). */
export const HUB_SITUATIONS = ['rain', 'cold', 'newterm'] as const;
export type HubSituationId = typeof HUB_SITUATIONS[number];
export const parseHubSituation = (raw: string | null): HubSituationId | null => (HUB_SITUATIONS as readonly string[]).includes(raw ?? '') ? raw as HubSituationId : null;

export const QUICK_PICK_COUNT = 3;
