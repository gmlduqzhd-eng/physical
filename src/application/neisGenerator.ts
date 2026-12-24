// 학교생활기록부에 옮겨 적기 전에 고쳐 쓰는 문장 초안.
// 모둠 기록만 알고 학생 한 명 한 명은 모른다. 그래서 기록에 없는 일은 쓰지 않고, 성취수준은 선생님이 고른 때에만 넣는다.
import type { GameRoom, MissionButton, RoomGroup } from '../domain/types';

export type GradeGroupKey = '1~2학년' | '3~4학년군' | '5~6학년군';
export type DomainKey = 'all' | 'exercise' | 'sports' | 'expression';
export type AchievementLevel = 'high' | 'mid' | 'low';

/** 복사·인쇄·파일의 첫 줄. 초안이라는 말이 문장과 떨어지지 않게 언제나 함께 나간다. */
export const DRAFT_NOTICE = '모둠 기록으로 만든 초안이에요. 학생별로 관찰한 내용으로 고쳐 쓰세요.';
export const NO_RECORD_TEXT = '활동 기록이 없어요. 관찰한 내용을 적어 주세요.';
export const EMPTY_TEXT = '적은 글이 없어요. 관찰한 내용을 적어 주세요.';
export const LEVEL_LABEL: Record<AchievementLevel, string> = { high: '상', mid: '중', low: '하' };

export interface NeisCommentResult {
  groupId: string;
  groupName: string;
  /** 선생님이 적은 학생 이름. 없으면 빈 글자. */
  studentName: string;
  score: number;
  missionsCount: number;
  isDefused: boolean;
  /** 점수·완료한 미션·마지막 미션 가운데 하나라도 기록이 있다. */
  hasRecord: boolean;
  /** 선생님이 고른 성취수준. 고르기 전이면 null. */
  level: AchievementLevel | null;
  /** 고른 수준의 문장이 가리키는 성취기준. 수준을 고르기 전이나 선생님이 글을 고친 뒤에는 비어 있다. */
  standardCodes: string[];
  standardTitle: string;
  /** 문장. 쓸 것이 없으면 빈 글자(화면과 파일에는 빈칸 표시가 나간다). */
  comment: string;
  charCount: number;
  byteCount: number;
}

export interface NeisGeneratorOptions {
  gradeGroup: GradeGroupKey;
  domain: DomainKey;
  /** 이 방에서 이어서 한 활동들. 여러 개면 모둠이 마친 활동만 문장에 적는다. */
  missions?: readonly MissionButton[] | null;
  /** 선생님이 고른 것과 적은 것. 모두 모둠 id로 찾는다. */
  levels?: Readonly<Record<string, AchievementLevel>>;
  names?: Readonly<Record<string, string>>;
  edits?: Readonly<Record<string, string>>;
}

// 한글 3바이트(UTF-8) / 나이스 기준 2~3바이트 바이트 계산기
export function calculateKoreanByte(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    if (charCode <= 0x007f) {
      bytes += 1;
    } else if (charCode <= 0x07ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

interface Standard { codes: string[]; title: string; /** '…하다'로 끝나는 할 일. 뒤에 수준 말이 붙는다. */ task: string; trait: '능력이' | '태도가' }
const STANDARDS: Record<GradeGroupKey, Record<DomainKey, Standard>> = {
  '1~2학년': {
    all: { codes: [], title: '', task: '활동 방법과 약속을 알고 알맞게 참여', trait: '태도가' },
    exercise: { codes: ['[즐거운 생활-신체활동]'], title: '기본 움직임', task: '기본 움직임을 상황에 맞게 조절', trait: '능력이' },
    sports: { codes: ['[즐거운 생활-신체활동]'], title: '함께하는 신체놀이', task: '놀이 규칙과 안전 약속을 지키며 참여', trait: '태도가' },
    expression: { codes: ['[즐거운 생활-신체활동]'], title: '몸으로 표현하기', task: '느낌과 생각을 몸으로 표현', trait: '능력이' },
  },
  '3~4학년군': {
    all: { codes: [], title: '', task: '활동 방법과 규칙을 알고 알맞게 참여', trait: '태도가' },
    exercise: { codes: ['[4체01-02]'], title: '기본 체력운동', task: '기본 체력 운동을 방법에 맞게 수행', trait: '능력이' },
    sports: { codes: ['[4체02-06]', '[4체02-09]'], title: '전략형 스포츠와 게임 규칙', task: '게임 규칙을 지키며 모둠 활동에 참여', trait: '태도가' },
    expression: { codes: ['[4체03-02]', '[4체03-04]'], title: '움직임 요소와 신체 표현', task: '움직임 요소를 살려 몸으로 표현', trait: '능력이' },
  },
  '5~6학년군': {
    all: { codes: [], title: '', task: '활동 방법과 규칙을 알고 알맞게 참여', trait: '태도가' },
    exercise: { codes: ['[6체01-05]'], title: '체력에 맞는 운동 실천', task: '자신의 체력에 맞는 운동을 실천', trait: '능력이' },
    sports: { codes: ['[6체02-05]', '[6체02-10]'], title: '전략형 스포츠와 스포츠맨십', task: '게임 전략을 알고 상황에 맞게 활용', trait: '능력이' },
    expression: { codes: ['[6체03-04]', '[6체03-05]'], title: '신체 표현 만들기', task: '주제에 맞는 동작을 만들어 표현', trait: '능력이' },
  },
};

/** 선생님이 고른 수준만 말로 옮긴다. 보지 않은 행동(역할 나누기·친구 돕기·끝까지 하기)은 지어내지 않는다. */
function levelSentence({ task, trait }: Standard, level: AchievementLevel): string {
  if (level === 'high') return `${task}하는 ${trait} 돋보임.`;
  if (level === 'mid') return `${task}할 수 있음.`;
  return `${task}하는 연습이 더 필요하며 앞으로의 성장이 기대됨.`;
}

const quoted = (names: readonly string[]) => names.map(name => `'${name}'`).join(', ');
const missionIds = (group: RoomGroup) =>
  Array.isArray(group.completed_missions) ? [...new Set(group.completed_missions.filter(id => typeof id === 'string'))] : [];
const hasGroupRecord = (group: RoomGroup) => (Number.isFinite(group.score) && group.score > 0) || missionIds(group).length > 0 || Boolean(group.is_defused);

const DONE = ' 활동 완료';
/** 수업방 하나로 활동을 여러 개 이어서 했으면 그 활동들. 하나뿐이면 방 이름이 곧 활동 이름이라 비워 둔다. */
function lessonActivities(missions: NeisGeneratorOptions['missions']): { id: string; name: string }[] {
  const list = (missions ?? []).filter(item => item.requires_approval && item.title?.endsWith(DONE)).map(item => ({ id: item.id, name: item.title.slice(0, -DONE.length) }));
  return list.length > 1 ? list : [];
}
const roomActivity = (gameRoom: GameRoom | null) => gameRoom?.name?.trim() || '모둠 신체활동';

/** 기록에 남은 사실만 적는다. 판단하는 말과 0개짜리 미션 수는 쓰지 않는다. */
function recordedFacts(group: RoomGroup, gameRoom: GameRoom | null, missions: NeisGeneratorOptions['missions']): string {
  if (!hasGroupRecord(group)) return '';
  const done = missionIds(group), lesson = lessonActivities(missions);
  // 활동을 여러 개 한 방에서는 이 모둠이 마친 것만 이름을 적는다. 첫 활동 이름(방 이름)을 모두에게 적으면 틀릴 수 있다.
  const names = lesson.length ? [...new Set(lesson.filter(item => done.includes(item.id)).map(item => item.name))] : [roomActivity(gameRoom)];
  const where = group.group_name.endsWith('모둠') ? `'${group.group_name}'에서` : `'${group.group_name}' 모둠에서`;
  const facts = [names.length ? `${where} ${quoted(names)} 활동에 참여함.` : `${where} 신체활동에 참여함.`];
  if (done.length) facts.push(`모둠이 함께 미션 ${done.length}개를 완료함.`);
  if (group.is_defused) facts.push('모둠이 마지막 미션까지 마침.');
  return facts.join(' ');
}

/** 모둠마다 문장 초안 하나. 등수가 드러나지 않게 이름 순서로 놓는다(점수가 바뀌어도 자리가 움직이지 않는다). */
export function generateNeisGroupComments(
  groups: readonly RoomGroup[],
  gameRoom: GameRoom | null,
  options: NeisGeneratorOptions
): NeisCommentResult[] {
  const standard = STANDARDS[options.gradeGroup][options.domain];
  return [...groups].sort((a, b) => a.group_name.localeCompare(b.group_name, 'ko', { numeric: true })).map(group => {
    const level = options.levels?.[group.id] ?? null;
    const studentName = options.names?.[group.id]?.trim() ?? '';
    const edited = options.edits?.[group.id];
    const draft = [recordedFacts(group, gameRoom, options.missions), level ? levelSentence(standard, level) : ''].filter(Boolean).join(' ');
    // 선생님이 고친 글은 그대로 쓴다. 이름·수준·학년군을 바꿔도 손대지 않는다.
    const comment = edited !== undefined ? (edited.trim() ? edited : '') : draft && studentName ? `${studentName} 학생은 ${draft}` : draft;
    const usesStandard = level !== null && edited === undefined;
    return {
      groupId: group.id,
      groupName: group.group_name,
      studentName,
      score: Number.isFinite(group.score) ? group.score : 0,
      missionsCount: missionIds(group).length,
      isDefused: Boolean(group.is_defused),
      hasRecord: hasGroupRecord(group),
      level,
      standardCodes: usesStandard ? standard.codes : [],
      standardTitle: usesStandard ? standard.title : '',
      comment,
      charCount: comment.length,
      byteCount: calculateKoreanByte(comment),
    };
  });
}

/** 우리 반 활동 기록. 기록이 하나도 없으면 빈 목록이다. */
export function generateClassGeneralComment(
  gameRoom: GameRoom | null,
  groups: readonly RoomGroup[],
  missions?: NeisGeneratorOptions['missions']
): { title: string; lines: string[] } {
  const title = '우리 반 활동 기록';
  const recorded = groups.filter(hasGroupRecord);
  if (!recorded.length) return { title, lines: [] };
  const lesson = lessonActivities(missions);
  const names = lesson.length ? [...new Set(lesson.map(item => item.name))] : [roomActivity(gameRoom)];
  const missionTotal = recorded.reduce((sum, group) => sum + missionIds(group).length, 0);
  const finished = recorded.filter(group => group.is_defused).length;
  const lines = [
    `${quoted(names)} 활동을 함.`,
    recorded.length === groups.length ? `모둠 ${groups.length}개 모두 활동 기록이 있음.` : `모둠 ${groups.length}개 가운데 ${recorded.length}개에 활동 기록이 있음.`,
  ];
  if (missionTotal) lines.push(`모둠이 완료한 미션은 모두 ${missionTotal}개임.`);
  if (finished) lines.push(`모둠 ${finished}개가 마지막 미션까지 마침.`);
  return { title, lines };
}

/** 문장이 없을 때 보여 줄 말. 기록은 있는데 선생님이 글을 지운 때는 '기록이 없다'고 하지 않는다. */
export const emptyDraftText = (item: Pick<NeisCommentResult, 'hasRecord'>) => item.hasRecord ? EMPTY_TEXT : NO_RECORD_TEXT;
/** 밖으로 나가는 글(복사·파일·인쇄)에서 문장 자리. 빈칸은 빈칸이라고 적는다. */
export const draftOrBlank = (item: Pick<NeisCommentResult, 'comment' | 'hasRecord'>) => item.comment || `[빈칸] ${emptyDraftText(item)}`;
export const draftHeading = (item: Pick<NeisCommentResult, 'groupName' | 'studentName' | 'level'>) =>
  `${item.studentName ? `${item.studentName} (${item.groupName})` : item.groupName}${item.level ? ` · 성취수준 ${LEVEL_LABEL[item.level]}` : ''}`;

/** 한 덩어리를 복사할 때. 첫 줄은 늘 초안이라는 알림이다. */
export const withDraftNotice = (text: string) => `${DRAFT_NOTICE}\n\n${text}`;
/** 모두 복사하거나 글 파일로 남길 때의 모둠별 문장. */
export const draftListText = (items: readonly NeisCommentResult[]) => items.map(item => `▶ ${draftHeading(item)}\n${draftOrBlank(item)}`).join('\n\n');
