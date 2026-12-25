// 생활기록부 문장 초안에서 선생님이 고르고 적은 것. 창의 화면·CSV와 관리자 화면의 글 파일이 같은 내용을 쓴다.
import {
  generateNeisGroupComments,
  type AchievementLevel,
  type DomainKey,
  type GradeGroupKey,
  type NeisCommentResult,
  type NeisGeneratorOptions
} from './neisGenerator';
import type { RoomGroup } from '../domain/types';

export interface ReportDraft {
  grade: GradeGroupKey;
  domain: DomainKey;
  /** 모두 모둠 id로 찾는다. */
  levels: Record<string, AchievementLevel>;
  edits: Record<string, string>;
  names: Record<string, string>;
  /** 글을 고치고 있는 모둠. */
  editing: string | null;
}

// 수업이 끝나 TV가 결과 화면으로 바뀌면 창이 새로 만들어진다. 고친 글이 사라지지 않게 창 밖에 둔다.
// 학생 이름이 들어갈 수 있어 이 탭의 메모리에만 두고 저장소에는 남기지 않는다(새로 고치면 지워진다).
let kept: ReportDraft = { grade: '3~4학년군', domain: 'all', levels: {}, edits: {}, names: {}, editing: null };
export const keptDraft = (): ReportDraft => kept;
export const keepDraft = (draft: ReportDraft): void => { kept = draft; };

/** 고른 수준·적은 이름·고친 문장이 들어간 모둠별 목록. draft를 주지 않으면 창에 마지막으로 남은 것을 쓴다. */
export const draftComments = (
  groups: readonly RoomGroup[],
  missions: NeisGeneratorOptions['missions'],
  draft: ReportDraft = kept
): NeisCommentResult[] => generateNeisGroupComments(groups, {
  gradeGroup: draft.grade,
  domain: draft.domain,
  missions,
  levels: draft.levels,
  names: draft.names,
  edits: draft.edits,
});
