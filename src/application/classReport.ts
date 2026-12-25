import type { RoomGroup, GameRoom, MissionButton } from '../domain/types';
import { anyoneScored, rankGroups } from '../domain/ranking';
import { lessonTime } from '../domain/roomAutoClose';
import {
  DRAFT_NOTICE,
  LEVEL_LABEL,
  NO_RECORD_TEXT,
  draftListText,
  draftOrBlank,
  generateNeisGroupComments,
  generateClassGeneralComment,
  type GradeGroupKey,
  type DomainKey,
  type NeisCommentResult
} from './neisGenerator';

export function escapeCsvCell(value: unknown): string {
  let text = typeof value === 'number' && Number.isFinite(value) ? String(value) : String(value ?? '');
  // A quoted CSV cell can still be evaluated as a spreadsheet formula.
  if (typeof value !== 'number' && /^[\s\uFEFF]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function recordedGroupComment(group: RoomGroup): string {
  const score = Number.isFinite(group.score) ? group.score : 0;
  const missions = Array.isArray(group.completed_missions)
    ? new Set(group.completed_missions.filter(id => typeof id === 'string')).size : 0;
  return `'${group.group_name}' 모둠은 최종 ${score.toLocaleString('ko-KR')}점과 미션 ${missions}개 완료가 기록됨. 최종 해체 ${group.is_defused ? '성공' : '미완료'} 상태임. 학생별 활동 과정과 역할은 교사 관찰 기록으로 보완할 수 있음.`;
}

export interface ClassReportCsvOptions {
  gradeGroup?: GradeGroupKey;
  domain?: DomainKey;
  missions?: readonly MissionButton[] | null;
  finalizedComments?: NeisCommentResult[];
}

export function buildClassReportCsv(groups: RoomGroup[], options?: ClassReportCsvOptions): string {
  // 화면에서 선생님이 고른 수준과 고친 문장이 오면 그대로 쓴다.
  const neisList = options?.finalizedComments && options.finalizedComments.length > 0
    ? options.finalizedComments
    : generateNeisGroupComments(groups, {
        gradeGroup: options?.gradeGroup || '3~4학년군',
        domain: options?.domain || 'all',
        missions: options?.missions,
      });

  const headers = [
    '모둠',
    '학생 이름',
    '점수',
    '완료 미션 수',
    '마지막 미션',
    '성취수준(선생님이 고름)',
    '참고 성취기준',
    '성취기준 내용',
    '생활기록부 문장 초안',
    '글자 수',
    '바이트'
  ];

  const rows = neisList.map((item) => [
    item.groupName,
    item.studentName,
    item.score,
    item.missionsCount,
    item.isDefused ? '마침' : '',
    item.level ? LEVEL_LABEL[item.level] : '',
    item.standardCodes.join(', '),
    item.standardTitle,
    draftOrBlank(item),
    item.charCount,
    item.byteCount,
  ]);

  // 표에서 가장 먼저 보이는 첫 줄에 초안이라고 적는다. 등수는 문장과 함께 내보내지 않는다.
  return '\uFEFF' + [[DRAFT_NOTICE], headers, ...rows].map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildComprehensiveReportText(
  room: GameRoom,
  groups: RoomGroup[],
  gradeGroup: GradeGroupKey = '3~4학년군',
  domain: DomainKey = 'all',
  missions?: readonly MissionButton[] | null,
  /** 선생님이 고르고 고친 목록. 없으면 처음 초안을 만든다. */
  finalizedComments?: readonly NeisCommentResult[]
): string {
  const ranked = rankGroups(groups);
  const scored = anyoneScored(groups);
  // 내려받은 날이 아니라 수업한 날을 적는다(종료를 잊은 방의 결과는 며칠 뒤에 저장한다).
  const day = new Date(lessonTime(room, groups) ?? Date.now());
  const dateStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  
  const generalNeis = generateClassGeneralComment(groups, missions);
  const neisItems = finalizedComments ?? generateNeisGroupComments(groups, { gradeGroup, domain, missions });

  let out = `${DRAFT_NOTICE}\n`;
  out += `==========================================================\n`;
  out += `📋 땀방울 원정대 수업 리포트와 생활기록부 문장 초안\n`;
  out += `==========================================================\n`;
  out += `📅 수업 일시: ${dateStr}\n`;
  out += `🏫 수업/방 이름: ${room.name}\n`;
  out += `🔑 수업 PIN: ${room.pin_code}\n\n`;

  out += `[1] 🏆 명예의 전당 및 최종 순위\n`;
  out += `----------------------------------------------------------\n`;
  ranked.forEach(({ group: g, rank }) => {
    const medal = scored ? ['🥇', '🥈', '🥉'][rank - 1] ?? `${rank}위` : '👏';
    const done = g.completed_missions?.length || 0;
    out += `${medal} ${g.group_name} : ${g.score.toLocaleString()}점 (미션 ${done}회 완료${g.is_defused ? ', 마지막 미션까지 마침' : ''})\n`;
  });

  out += `\n[2] 📝 ${generalNeis.title}\n`;
  out += `----------------------------------------------------------\n`;
  out += generalNeis.lines.length ? generalNeis.lines.map(l => `• ${l}\n`).join('') : `[빈칸] ${NO_RECORD_TEXT}\n`;

  // 이 부분만 따로 옮겨 붙여도 초안이라는 말이 따라가게 한 번 더 적는다.
  out += `\n[3] 🌟 모둠별 생활기록부 문장 초안\n`;
  out += `----------------------------------------------------------\n`;
  out += `${DRAFT_NOTICE}\n\n${draftListText(neisItems)}\n`;

  out += `\n==========================================================\n`;
  out += `© 땀방울 원정대\n`;

  return out;
}
