import { lessonTransferLinkOrNull } from '../src/domain/publicLessonTransfer';
import type { AiResponse, TeacherOutput, TeacherTask } from '../src/domain/teacherAi';
import { AVAILABLE_GAMES } from '../src/domain/gamesData';
import type { StudioInput } from './domain';
import { APP_ORIGIN } from './studioHandoff';

export type StudioForm = Omit<StudioInput, 'task'> & { task: TeacherTask };

export const activityName = (id: string) => AVAILABLE_GAMES.find(game => game.type === id)?.name ?? '활동';

/** 채택한 활동을 학생 앱의 수업방 준비 화면으로 여는 주소. 만들 수 없으면 null(그 단추만 숨긴다). */
export function setupLink(form: Pick<StudioForm, 'grade' | 'goal' | 'place' | 'device' | 'minutes'>, activityId: string | null, origin = APP_ORIGIN): string | null {
  return lessonTransferLinkOrNull(origin, { v: 1, activityId, grade: form.grade, goal: form.goal, place: form.place, device: form.device, minutes: form.minutes });
}

/** 초안을 글로 바꾼다. 내려받는 파일과 '화면이 멈췄어요'의 초안 글이 함께 쓴다. */
export function draftText(draft: TeacherOutput, response: AiResponse | null, heading: string): string {
  return [draft.title, heading, ...draft.recommendations.map(r => `${activityName(r.activityId)}\n${r.reason}`), ...draft.sections.map(s => `${s.heading}${s.minutes === null ? '' : ` · ${s.minutes}분`}\n${s.content}`), '안전 원문', ...draft.safety.map(s => s.quote), '교사 확인', ...draft.teacherChecks, '활동 원문 근거', ...[...draft.recommendations, ...draft.sections].flatMap(s => s.citations.map(c => `${c.activityId}/${c.field}: ${c.quote}`)), ...(response ? [`모델 ${response.model} / ${response.generatedAt} / 자료 ${response.sourceVersion}`] : [])].join('\n\n');
}
