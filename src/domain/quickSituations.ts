/** 활동 찾기의 상황 단추. 누르면 그 상황에 맞는 활동만 남는다(고르는 규칙은 quickPicks.ts). */
export type QuickSituationId = 'five' | 'classroom' | 'noprep' | 'big' | 'rain' | 'cold' | 'newterm';
export interface QuickSituation { id: QuickSituationId; label: string; emoji: string }

export const QUICK_SITUATIONS: readonly QuickSituation[] = [
  { id: 'five', label: '5분 남았어요', emoji: '⏱' },
  { id: 'classroom', label: '교실에서', emoji: '🏫' },
  { id: 'noprep', label: '준비물 없이', emoji: '🙌' },
  { id: 'big', label: '강당·운동장에서', emoji: '🏟' },
  // 날씨·계절 상황: 밖에 못 나가는 날, 몸이 굳은 날, 서로 낯선 학기 초에 고를 활동.
  { id: 'rain', label: '비 오는 날', emoji: '🌧' },
  { id: 'cold', label: '추운 날 몸 데우기', emoji: '🧣' },
  { id: 'newterm', label: '학기 초 친해지기', emoji: '🤝' },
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
/** 주소의 ?situation= 값이 아는 상황이면 그 번호. */
export const parseHubSituation = (raw: string | null): QuickSituationId | null => QUICK_SITUATIONS.find(s => s.id === raw)?.id ?? null;
