import type { AiResponse, TeacherOutput } from '../src/domain/teacherAi';
import type { StudioForm } from './studioForm';

/**
 * 화면이 멈췄을 때 초안을 되찾기 위한 임시 기억. 이 탭의 메모리에만 두고 브라우저 저장소에는 쓰지 않는다
 * (개인정보 안내대로 새로고침하면 사라진다). 마지막으로 제대로 그려진 화면의 값만 남는다.
 */
export interface StudioSnapshot { form: StudioForm; step: number; chosen: boolean; response: AiResponse | null; draft: TeacherOutput | null }

let last: StudioSnapshot | null = null;
export function rememberStudio(snapshot: StudioSnapshot) { last = snapshot; }
export function recallStudio(): StudioSnapshot | null { return last; }
