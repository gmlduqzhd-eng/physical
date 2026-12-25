import {FLAGSHIP_GAMES} from './flagship.js';
import {isAvailableGame} from './gameLifecycle.js';
import {SIGNATURE_GAME_DEFS} from './signatureGames.js';
import {PHONE_GAME_DEFS} from './phonePlayCatalog.js';
import {LOW_GAME_DEFS} from './lowPlays.js';
import {isNotForLow,reviewedGrades} from './lowGradeReview.js';
import {isSafetyLessonId,SAFETY_LESSONS} from './safetyLessons.js';
import { EXPEDITION_B_GAME_DEFS } from './expeditionCatalog.js';
import { EXPEDITION_BY_ID } from './expeditionGames.js';
import { isQuestId, QUEST_META } from './movementQuests.js';
import { DESK_QUEST_IDS, DESK_QUEST_META } from './deskBallQuests.js';
// 2022 개정 초등 체육과 교육과정 연계 게임 데이터 및 메타데이터
import { EXPRESSION_GAMES } from '../presentation/components/minigames/expression/expressionGamesData.js';
import { CURRICULUM_GAMES_META } from '../presentation/components/minigames/curriculum/curriculumGamesMeta.js';

export type GradeGroup = '전체' | '1~2학년' | '3~4학년군' | '5~6학년군';
export type PeDomain2022 = '전체' | '운동' | '스포츠' | '표현';
export type SportType = '전체' | '기술형' | '전략형' | '생태형';
export type DeviceType = '스마트폰' | '태블릿 PC' | '데스크톱 PC';
export type DeviceFilter = '전체' | '스마트폰' | '태블릿 PC' | '데스크톱 PC';
export type PlayMode = '개인' | '협동';
export type PlayModeFilter = '전체' | '개인' | '협동';

export interface AchievementStandard {
  code: string; // e.g. '[4체01-02]'
  title: string; // e.g. '기본 체력운동 시도'
  desc: string; // e.g. '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.'
}

export interface GameDef {
  recommendedDevice?: DeviceType;
  type: string;
  name: string;
  emoji: string;
  desc: string;
  color: string;
  border: string;
  glow: string;
  difficulty: number;
  domain: '운동' | '스포츠' | '표현';
  sportType?: '기술형' | '전략형' | '생태형';
  subCategory: string;
  achievement: AchievementStandard;
  grades: ('1~2학년' | '3~4학년군' | '5~6학년군')[];
  activityType?: '개인' | '짝' | '모둠';
  durationMinutes?: number;
  equipment?: string[];
  safetyTips?: string[];
  spaces?: string[];
  physicalActivity?: boolean;
  devices: DeviceType[];
  playMode: PlayMode;
}

const BASE_GAMES: GameDef[] = [
  // 대표 게임(sig-*): signatureGames.ts에서 ready:true인 것만 들어온다.
  ...SIGNATURE_GAME_DEFS,
  ...FLAGSHIP_GAMES,
  ...PHONE_GAME_DEFS,
  ...LOW_GAME_DEFS,
  ...EXPEDITION_B_GAME_DEFS,
  // ─── 2022 개정 교육과정 연계 고도화 신규 게임 ───
  {
    type: 'space-occupier',
    name: '스마트 코트: 빈 공간 점령 작전',
    emoji: '🗺️',
    desc: '체육관 4색 콘 코트에서 수비수를 피해 빈 공간으로 신속히 분산 침투하는 모둠 전략 게임',
    color: 'from-blue-600 to-indigo-700',
    border: 'border-blue-400/40',
    glow: 'hover:shadow-blue-500/30',
    difficulty: 3,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '공간 만들기 및 분산 침투',
    achievement: {
      code: '[4체02-06]',
      title: '전략형 스포츠 기본 움직임',
      desc: '전략형 스포츠에 적합한 기본 움직임을 수행한다 (빈 공간 침투 및 분산 점령).',
    },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰', '태블릿 PC'],
    playMode: '협동',
    activityType: '모둠',
    durationMinutes: 15,
    equipment: ['4색 콘 (빨강, 파랑, 노랑, 초록)', '팀 조끼'],
    physicalActivity: true,
  },
  {
    type: 'relay-mission-runner',
    name: '모둠 스마트 바통 릴레이',
    emoji: '🏃',
    desc: '스마트폰을 바통 삼아 질주 후 반환점에서 체력 미션을 완수하고 돌아오는 팀 릴레이',
    color: 'from-amber-500 to-orange-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 3,
    domain: '운동',
    subCategory: '건강 체력 (순발력·심폐지구력)',
    achievement: {
      code: '[4체01-02]',
      title: '기본 체력운동 시도',
      desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다 (모둠 릴레이 체력 도전).',
    },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰', '태블릿 PC'],
    playMode: '협동',
    activityType: '모둠',
    durationMinutes: 15,
    equipment: ['반환점 콘 1개 (15m 거리)'],
    physicalActivity: true,
  },
  {
    type: 'body-rhythm-orchestrator',
    name: '바디 모션 심포니',
    emoji: '🎶',
    desc: '라반의 4대 움직임 요소를 조합한 4마디 리듬 시퀀스를 표현하고 상호 감상 평가하는 활동',
    color: 'from-emerald-500 to-teal-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 2,
    domain: '표현',
    subCategory: '움직임 언어 및 리듬 표현',
    achievement: {
      code: '[4체03-02]',
      title: '움직임 요소 표현 탐색',
      desc: '움직임 요소(신체·공간·노력·관계)에 따른 표현 방법을 탐색하고 시도하며 상호 감상한다.',
    },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰', '태블릿 PC'],
    playMode: '협동',
    activityType: '모둠',
    durationMinutes: 15,
    equipment: ['체육관 또는 교실 활동 공간'],
    physicalActivity: true,
  },

  // ==========================================
  // 1. [운동 영역] 체력, 건강, 성장·발달, 생활 습관, 안전
  // ==========================================
  {
    type: 'jump',
    name: '점프왕!',
    emoji: '⚡',
    desc: '폰을 들고 제자리에서 높이 연속 점프!',
    color: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '건강 체력 (순발력)',
    achievement: { code: '[4체01-02]', title: '기본 체력운동 시도', desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'squat',
    name: '스쿼트 챌린지',
    emoji: '🏋️',
    desc: '폰을 가슴에 안고 바른 자세로 스쿼트!',
    color: 'from-purple-500 to-indigo-600',
    border: 'border-purple-400/40',
    glow: 'hover:shadow-purple-500/30',
    difficulty: 3,
    domain: '운동',
    subCategory: '건강 체력 (근력·근지구력)',
    achievement: { code: '[6체01-02]', title: '체력 측정 및 운동 수행', desc: '체력을 측정하고 자신의 수준에 맞는 운동을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'run',
    name: '제자리 달리기',
    emoji: '🏃',
    desc: '폰을 손에 쥐고 제자리에서 힘차게 뛰기!',
    color: 'from-green-500 to-emerald-600',
    border: 'border-green-400/40',
    glow: 'hover:shadow-green-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '건강 체력 (심폐지구력)',
    achievement: { code: '[4체01-02]', title: '기본 체력운동 시도', desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'plank',
    name: '플랭크 챌린지',
    emoji: '🛡️',
    desc: '폰을 등에 올리고 수평으로 버티기!',
    color: 'from-emerald-500 to-teal-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 3,
    domain: '운동',
    subCategory: '건강 체력 (코어 근력)',
    achievement: { code: '[6체01-05]', title: '체력 운동의 끈기 있는 수행', desc: '체력 운동을 끈기 있게 규칙적으로 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'stretch',
    name: '스트레칭 타이머',
    emoji: '🧘',
    desc: '팔·옆구리·다리·발목을 그림 보며 천천히 늘려요!',
    color: 'from-teal-500 to-cyan-600',
    border: 'border-teal-400/40',
    glow: 'hover:shadow-teal-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '건강·생활 습관 (유연성)',
    achievement: { code: '[4체01-04]', title: '건강 생활 습관 실천', desc: '건강한 생활 습관을 이해하고 규칙적으로 실천한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인',
    activityType: '개인',
    durationMinutes: 3,
    equipment: ['팔을 벌려도 닿지 않는 개인 공간'],
    physicalActivity: true,
  },
  {
    type: 'one_leg',
    name: '한 발 서기',
    emoji: '🧍',
    desc: '한 발로 서서 폰의 수평을 20초간 유지!',
    color: 'from-emerald-500 to-green-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '운동 체력 (평형성)',
    achievement: { code: '[6체01-02]', title: '운동 체력(평형성) 측정', desc: '체력을 측정하고 자신의 수준에 맞는 운동을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'tilt_balance',
    name: '균형 잡기',
    emoji: '⚖️',
    desc: '폰을 정밀하게 기울여 구슬을 중앙에 유지!',
    color: 'from-cyan-500 to-slate-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '운동 체력 (평형성·조절)',
    achievement: { code: '[4체01-02]', title: '기본 체력운동 시도', desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'multi_touch',
    name: '양손 터치',
    emoji: '🖐️',
    desc: '화면 양쪽의 버튼을 양손으로 빠르게 터치!',
    color: 'from-violet-500 to-indigo-600',
    border: 'border-violet-400/40',
    glow: 'hover:shadow-violet-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '운동 체력 (양손 협응성)',
    achievement: { code: '[6체01-02]', title: '운동 체력(협응성) 발달', desc: '체력을 측정하고 자신의 수준에 맞는 운동을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'speed_circle',
    name: '빙글빙글!',
    emoji: '🌀',
    desc: '팔을 크게 뻗어 어깨 원운동 10바퀴!',
    color: 'from-cyan-500 to-teal-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '기본 체력운동 (가동성·순발력)',
    achievement: { code: '[4체01-02]', title: '기본 체력운동 시도', desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'fitness',
    name: '체력 룰렛',
    emoji: '🎰',
    desc: '룰렛을 돌려 나오는 랜덤 체육 미션 완수!',
    color: 'from-orange-500 to-red-600',
    border: 'border-orange-400/40',
    glow: 'hover:shadow-orange-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '체력 운동 실천 (종합)',
    achievement: { code: '[4체01-06]', title: '건강 생활 습관 실천', desc: '운동과 건강한 생활 습관 형성에 관심을 갖고 실천한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'shake',
    name: '바운스 충전',
    emoji: '🔋',
    desc: '폰을 흔들거나 연타해서 100% 충전하기!',
    color: 'from-yellow-500 to-amber-600',
    border: 'border-yellow-400/40',
    glow: 'hover:shadow-yellow-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '건강 체력 (순발력)',
    achievement: { code: '[4체01-02]', title: '기본 체력운동 시도', desc: '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'volcano',
    name: '화산 폭발',
    emoji: '🌋',
    desc: '10초 동안 화면을 빠르게 연타하여 게이지 폭발!',
    color: 'from-orange-500 to-red-600',
    border: 'border-orange-400/40',
    glow: 'hover:shadow-orange-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '운동 체력 (순발력·스피드)',
    achievement: { code: '[6체01-01]', title: '운동 체력 요소 탐색', desc: '건강 체력과 운동 체력의 의미·요소를 알고 운동 방법을 탐색한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'reaction',
    name: '반응속도 테스트',
    emoji: '⚡',
    desc: '화면이 초록색으로 바뀌는 순간 빛의 속도로 터치!',
    color: 'from-lime-500 to-green-600',
    border: 'border-lime-400/40',
    glow: 'hover:shadow-lime-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '운동 체력 (민첩성·반응시간)',
    achievement: { code: '[6체01-02]', title: '민첩성 체력 측정·수행', desc: '체력을 측정하고 자신의 수준에 맞는 운동을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'scream',
    name: '소리질러!',
    emoji: '🎤',
    desc: '마이크를 향해 함성을 질러 스트레스 해소!',
    color: 'from-blue-500 to-sky-600',
    border: 'border-blue-400/40',
    glow: 'hover:shadow-blue-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '건강 생활 습관 (정서 관리)',
    achievement: { code: '[4체01-04]', title: '정서 관리 습관 실천', desc: '건강한 생활 습관을 이해하고 규칙적으로 실천한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'arm_raise',
    name: '하늘 높이!',
    emoji: '🙌',
    desc: '팔을 하늘 높이 힘차게 올렸다 내리기 반복!',
    color: 'from-orange-500 to-amber-600',
    border: 'border-orange-400/40',
    glow: 'hover:shadow-orange-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '기본 움직임 (뻗기·버티기)',
    achievement: { code: '[4체01-05]', title: '안전한 기본 움직임', desc: '자신의 신체적 특징을 긍정적으로 인식하고 안전하게 운동한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'wave',
    name: '좌우 흔들기',
    emoji: '👋',
    desc: '상체와 팔을 좌우로 크게 흔들며 스트레칭!',
    color: 'from-pink-500 to-fuchsia-600',
    border: 'border-pink-400/40',
    glow: 'hover:shadow-pink-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '건강·운동 습관 (맨손체조)',
    achievement: { code: '[4체01-04]', title: '맨손체조 생활 실천', desc: '건강한 생활 습관을 이해하고 규칙적으로 실천한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '협동'
  },
  {
    type: 'math',
    name: '계산왕 스프린트',
    emoji: '🔢',
    desc: '20초 안에 빠른 뇌 활성화 사칙연산 풀기!',
    color: 'from-teal-500 to-emerald-600',
    border: 'border-teal-400/40',
    glow: 'hover:shadow-teal-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '뇌건강 인지 운동',
    achievement: { code: '[4체01-01]', title: '신체·두뇌 건강 이해', desc: '운동과 체력의 의미 및 관계를 이해한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'color_word',
    name: '색깔 읽기 챌린지',
    emoji: '🎨',
    desc: '글자의 뜻이 아닌 시각 색상을 구별하는 뇌 협응!',
    color: 'from-pink-500 to-violet-600',
    border: 'border-pink-400/40',
    glow: 'hover:shadow-pink-500/30',
    difficulty: 3,
    domain: '운동',
    subCategory: '신경 협응 인지 운동',
    achievement: { code: '[6체01-01]', title: '신체 협응 요소 탐색', desc: '건강 체력과 운동 체력의 의미·요소를 알고 운동 방법을 탐색한다.' },
    grades: ['5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },

  // ==========================================
  // 2. [스포츠 영역] 기술형 · 전략형 · 생태형
  // ==========================================
  // --- 기술형 (기록형, 동작형, 투기형, 표적 활동) ---
  {
    type: 'target',
    name: '타겟 조준',
    emoji: '🎯',
    desc: '줄어드는 조준원이 가장 작아진 순간 명중!',
    color: 'from-amber-500 to-orange-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '표적 활동 (조작 움직임)',
    achievement: { code: '[4체02-05]', title: '기술형 표적 활동 움직임', desc: '기술형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'whack_a_mole',
    name: '별 두더지 잡기',
    emoji: '⭐',
    desc: '3×3 그리드에서 깜빡이는 별 표적을 타격!',
    color: 'from-emerald-500 to-teal-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '표적·조작 활동',
    achievement: { code: '[6체02-02]', title: '기술형 스포츠 기본 기능', desc: '기술형 스포츠의 기본 기능을 파악하고 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'stopwatch',
    name: '스탑워치 눈치',
    emoji: '⏱️',
    desc: '정확한 감각으로 목표 시간(7.00초)을 정밀 계측!',
    color: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '기록형 활동 (시간 계측)',
    achievement: { code: '[6체02-02]', title: '기록형 스포츠 기능 수행', desc: '기술형 스포츠의 기본 기능을 파악하고 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'left_right',
    name: '좌우 반사신경',
    emoji: '👈👉',
    desc: '표적이 나타난 방향으로 민첩하게 반사 반응!',
    color: 'from-blue-500 to-orange-600',
    border: 'border-blue-400/40',
    glow: 'hover:shadow-blue-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '비이동 반사 움직임',
    achievement: { code: '[4체02-03]', title: '기본 움직임 기술 수행', desc: '움직임 요소에 따라 기본 움직임 기술을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'direction',
    name: '방향 스와이프',
    emoji: '👆',
    desc: '화살표 방향으로 신속하게 스와이프 조작!',
    color: 'from-teal-500 to-cyan-600',
    border: 'border-teal-400/40',
    glow: 'hover:shadow-teal-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '조작 움직임 (방향 전환)',
    achievement: { code: '[4체02-03]', title: '기본 움직임 기술 수행', desc: '움직임 요소에 따라 기본 움직임 기술을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'zone_touch',
    name: '구역 터치 달리기',
    emoji: '🏃‍♂️',
    desc: '사방의 구역 표적을 민첩하게 터치하며 왕복!',
    color: 'from-indigo-500 to-violet-600',
    border: 'border-indigo-400/40',
    glow: 'hover:shadow-indigo-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '이동 움직임 (방향 전환 달리기)',
    achievement: { code: '[4체02-03]', title: '이동 움직임 기술 수행', desc: '움직임 요소에 따라 기본 움직임 기술을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'zigzag',
    name: '지그재그 런!',
    emoji: '⚡',
    desc: '좌우 번갈아 나타나는 지점을 순차적으로 터치!',
    color: 'from-lime-500 to-green-600',
    border: 'border-lime-400/40',
    glow: 'hover:shadow-lime-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '복합 이동 움직임',
    achievement: { code: '[4체02-04]', title: '복합 움직임 기술 수행', desc: '기본 움직임을 연결한 복합 움직임 기술을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'punch',
    name: '에어 펀치!',
    emoji: '🥊',
    desc: '허공을 향해 시원하고 절도 있게 펀치 동작!',
    color: 'from-red-500 to-rose-600',
    border: 'border-red-400/40',
    glow: 'hover:shadow-red-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '투기형 활동 (타격 기술)',
    achievement: { code: '[6체02-02]', title: '투기형 스포츠 기본 기능', desc: '기술형 스포츠의 기본 기능을 파악하고 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'tilt_race',
    name: '기울기 레이스',
    emoji: '📱',
    desc: '폰을 정밀하게 기울여 별 표적을 획득하는 레이스!',
    color: 'from-sky-500 to-blue-600',
    border: 'border-sky-400/40',
    glow: 'hover:shadow-sky-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '표적 제어 (조작 움직임)',
    achievement: { code: '[4체02-05]', title: '기술형 스포츠 조작 수행', desc: '기술형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'tug_of_war',
    name: '스마트 줄다리기',
    emoji: '🏋️',
    desc: '상대편과 팽팽한 힘과 연타로 줄다리기 대결!',
    color: 'from-slate-500 to-zinc-600',
    border: 'border-slate-400/40',
    glow: 'hover:shadow-slate-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '대결·투기형 (당기기 힘 겨루기)',
    achievement: { code: '[4체02-05]', title: '기술형 스포츠 움직임', desc: '기술형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },

  // --- 전략형 (공간 탐색, 패턴, 심리 전략 게임) ---
  {
    type: 'number_grid',
    name: '순차적 암호 해제',
    emoji: '🔢',
    desc: '1부터 9까지 최적의 동선을 찾아 빠르게 터치!',
    color: 'from-red-500 to-rose-600',
    border: 'border-red-400/40',
    glow: 'hover:shadow-red-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '공간 탐색 전략 게임',
    achievement: { code: '[4체02-06]', title: '전략형 스포츠 기본 움직임', desc: '전략형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'memory',
    name: '컬러 패턴 기억',
    emoji: '🧠',
    desc: '반짝이는 컬러 시퀀스 패턴을 기억하고 재현!',
    color: 'from-indigo-500 to-purple-600',
    border: 'border-indigo-400/40',
    glow: 'hover:shadow-indigo-500/30',
    difficulty: 3,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '패턴 전략 인지 게임',
    achievement: { code: '[6체02-06]', title: '전략형 게임 전략 적용', desc: '전략형 스포츠의 활동 방법과 기본 전략을 게임에 적용한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'card_match',
    name: '짝 맞추기',
    emoji: '🃏',
    desc: '카드 위치를 전략적으로 기억해 같은 짝 맞추기!',
    color: 'from-violet-500 to-purple-600',
    border: 'border-violet-400/40',
    glow: 'hover:shadow-violet-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '시각 공간 전략 게임',
    achievement: { code: '[4체02-06]', title: '전략형 스포츠 참여', desc: '전략형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'balloon',
    name: '풍선 불기',
    emoji: '🎈',
    desc: '터지기 직전의 타이밍을 노려 점수를 수금하는 전략!',
    color: 'from-pink-500 to-rose-600',
    border: 'border-pink-400/40',
    glow: 'hover:shadow-pink-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '위험 판단 심리 전략',
    achievement: { code: '[6체02-06]', title: '전략형 게임 전략 적용', desc: '전략형 스포츠의 활동 방법과 기본 전략을 게임에 적용한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },

  // --- 생태형 (민속놀이, 자연·환경 규칙 놀이) ---
  {
    type: 'red_green',
    name: '무궁화꽃이 피었습니다',
    emoji: '🚦',
    desc: '초록불일 때 전진! 빨간불일 때는 완벽한 얼음!',
    color: 'from-emerald-500 to-red-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '민속놀이 (정지와 이동 신체조절)',
    achievement: { code: '[4체02-07]', title: '생태형 민속놀이 움직임', desc: '생태형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '협동'
  },
  {
    type: 'freeze',
    name: '얼음 땡!',
    emoji: '🧊',
    desc: '신나게 움직이다가 멈춤 신호에 즉시 정지!',
    color: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '민속 신체놀이 (규칙 준수)',
    achievement: { code: '[6체02-08]', title: '생태형 민속놀이 기능 수행', desc: '생태형 스포츠의 기본 기능을 파악하고 수행한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '협동'
  },
  {
    type: 'coin_flip',
    name: '동전 뒤집기',
    emoji: '🪙',
    desc: '앞/뒤 예측과 승부의 규칙을 지키는 전통 동전 놀이!',
    color: 'from-amber-500 to-yellow-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '전통 놀이 (규칙 준수)',
    achievement: { code: '[4체02-09]', title: '게임 최선 및 규칙 준수', desc: '게임에 최선을 다하고 규칙을 지킨다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'fate_card',
    name: '운명의 카드',
    emoji: '🃏',
    desc: '카드 선택으로 승패를 인정하고 즐기는 놀이 문화!',
    color: 'from-fuchsia-500 to-purple-600',
    border: 'border-fuchsia-400/40',
    glow: 'hover:shadow-fuchsia-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '생활 여가 놀이 (상대 인정)',
    achievement: { code: '[6체02-10]', title: '목표 노력 및 상대 인정', desc: '목표 달성을 위해 노력하고 상대의 기술을 인정한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },

  // ==========================================
  // 3. [표현 영역] 기본 움직임 표현, 스포츠·전통·현대 표현
  // ==========================================
  {
    type: 'dance_pose',
    name: '댄스 포즈',
    emoji: '💃',
    desc: '화면 지시에 맞춰 개성 넘치는 포즈를 표현!',
    color: 'from-fuchsia-500 to-pink-600',
    border: 'border-fuchsia-400/40',
    glow: 'hover:shadow-fuchsia-500/30',
    difficulty: 1,
    domain: '표현',
    subCategory: '현대 표현 (라인댄스·동작)',
    achievement: { code: '[6체03-06]', title: '현대 표현 기본 동작', desc: '현대 표현의 기본 동작을 파악하고 표현한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'animal',
    name: '동물 체조',
    emoji: '🐾',
    desc: '토끼뜀, 곰걸음 등 동물들의 움직임을 모방 표현!',
    color: 'from-amber-500 to-yellow-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 1,
    domain: '표현',
    subCategory: '사물·자연 모방 표현',
    achievement: { code: '[4체03-03]', title: '사물·자연 모방 표현', desc: '사물이나 자연을 움직임으로 모방하여 표현한다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'circle_draw',
    name: '원 그리기 대결',
    emoji: '⭕',
    desc: '팔을 부드럽고 크게 뻗어 공간에 원형 궤적 표현!',
    color: 'from-rose-500 to-pink-600',
    border: 'border-rose-400/40',
    glow: 'hover:shadow-rose-500/30',
    difficulty: 2,
    domain: '표현',
    subCategory: '움직임 요소 표현 (공간·궤적)',
    achievement: { code: '[4체03-02]', title: '움직임 요소 표현 탐색', desc: '움직임 요소에 따른 표현 방법을 탐색하고 시도한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC'],
    playMode: '개인'
  },
  {
    type: 'trace_shape',
    name: '도형 따라 그리기',
    emoji: '✏️',
    desc: '별, 하트, 삼각형 등의 윤곽을 신체로 따라 그리기!',
    color: 'from-emerald-500 to-green-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 2,
    domain: '표현',
    subCategory: '도구 및 형태 표현',
    achievement: { code: '[4체03-06]', title: '도구 활용 움직임 표현', desc: '도구를 활용하여 움직임을 표현한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'body_twist',
    name: '몸 비틀기!',
    emoji: '🔄',
    desc: '몸을 좌우로 비틀며 회전 리듬을 신체로 표현!',
    color: 'from-amber-500 to-orange-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '표현',
    subCategory: '기초 신체 표현 (회전·비틀기)',
    achievement: { code: '[4체03-05]', title: '기본 움직임 리듬 표현', desc: '기본 움직임을 리듬에 맞춰 표현한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },

  // ==========================================
  // [신규 신체활동 게임 8종]
  // ==========================================
  // --- 신규 운동 영역 (2종) ---
  {
    type: 'pulse-detective',
    name: '심박 탐정단',
    emoji: '🔍',
    desc: '안정 시, 운동 직후, 회복 후 15초 맥박 변화를 탐색!',
    color: 'from-rose-500 to-red-600',
    border: 'border-rose-400/40',
    glow: 'hover:shadow-rose-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '건강 체력 (심폐지구력·신체변화)',
    achievement: { code: '[6체01-01]', title: '운동 전후 신체 변화 탐색', desc: '건강 체력과 운동 체력의 의미·요소를 알고 운동 방법을 탐색한다.' },
    grades: ['5~6학년군'],
    activityType: '개인',
    durationMinutes: 4,
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'posture-guardian',
    name: '자세 수호 로봇',
    emoji: '🤖',
    desc: '의자 앉기, 짐 들기 등 5대 바른 자세를 10초씩 유지 수리!',
    color: 'from-indigo-500 to-blue-600',
    border: 'border-indigo-400/40',
    glow: 'hover:shadow-indigo-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '건강·안전 생활 습관 (바른 자세)',
    achievement: { code: '[4체01-04]', title: '건강한 생활 습관 실천', desc: '건강한 생활 습관을 이해하고 규칙적으로 실천한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '개인',
    durationMinutes: 4,
    equipment: ['의자 또는 가벼운 물건'],
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },

  // --- 신규 스포츠 영역 (4종) ---
  {
    type: 'rolling-curling',
    name: '공 굴림 컬링 원정',
    emoji: '🥌',
    desc: '실제 공을 바닥 표적으로 굴려 5회 시도 점수와 힘 조절 분석!',
    color: 'from-amber-500 to-yellow-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '기술형',
    subCategory: '표적 활동 (힘 조절 조작)',
    achievement: { code: '[4체02-05]', title: '기술형 표적 활동 기본 움직임', desc: '기술형 스포츠에 적합한 기본 움직임을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '개인',
    durationMinutes: 5,
    equipment: ['공 1개', '바닥 표적'],
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'pass-gate-rescue',
    name: '패스 게이트 구조대',
    emoji: '🥅',
    desc: '콘 게이트 사이로 모둠원 전원이 협력 패스를 성공시키는 미션!',
    color: 'from-blue-500 to-cyan-600',
    border: 'border-blue-400/40',
    glow: 'hover:shadow-blue-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '협력 패스 전략 (모둠)',
    achievement: { code: '[4체02-06]', title: '전략형 스포츠 기본 움직임과 배려', desc: '전략형 스포츠에 적합한 기본 움직임을 수행하고 팀원과 협력한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '모둠',
    durationMinutes: 5,
    equipment: ['공 1개', '콘 4~6개'],
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'dribble-rhythm',
    name: '드리블 박자 공장',
    emoji: '🥁',
    desc: '메트로놈 박자(60/90/120 BPM)에 맞춰 20초간 안정적 공 통제!',
    color: 'from-orange-500 to-amber-600',
    border: 'border-orange-400/40',
    glow: 'hover:shadow-orange-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '조작 움직임 (리듬 드리블)',
    achievement: { code: '[4체02-03]', title: '기본 움직임 기술 수행', desc: '움직임 요소에 따라 기본 움직임 기술을 수행한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '개인',
    durationMinutes: 4,
    equipment: ['공 1개'],
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'open-space-tactician',
    name: '빈 공간 설계자',
    emoji: '🗺️',
    desc: '미니 전술판에서 빈 공간 침투 경로를 설계하고 실전 1분 실행!',
    color: 'from-cyan-500 to-teal-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 3,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '공간 침투 전술 (영역형/네트형)',
    achievement: { code: '[6체02-05]', title: '전략형 스포츠 기본 기능 및 전략 적용', desc: '전략형 스포츠의 기본 기능을 파악하고 기본 전략을 게임에 적용한다.' },
    grades: ['5~6학년군'],
    activityType: '모둠',
    durationMinutes: 5,
    equipment: ['공', '콘'],
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },

  // --- 신규 표현 영역 (2종) ---
  {
    type: 'emotion-thermometer',
    name: '감정 온도계',
    emoji: '🌡️',
    desc: '선택한 감정과 온도를 15초간 온몸으로 표현하고 짝과 감상 나누기!',
    color: 'from-purple-500 to-pink-600',
    border: 'border-purple-400/40',
    glow: 'hover:shadow-purple-500/30',
    difficulty: 1,
    domain: '표현',
    subCategory: '신체 감정 표현 및 감상',
    achievement: { code: '[4체03-04]', title: '느낌과 생각의 움직임 표현', desc: '느낌과 생각을 움직임으로 표현하고 서로의 움직임을 감상한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '짝',
    durationMinutes: 4,
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },
  {
    type: 'partner-robot-lab',
    name: '파트너 로봇 연구소',
    emoji: '🤖',
    desc: '몸으로 하는 코딩: 차례대로·되풀이·골라서 블록으로 프로그램을 짜면 짝이 로봇이 되어 몸으로 실행해요. 미션마다 역할을 바꿔요.',
    color: 'from-fuchsia-500 to-purple-600',
    border: 'border-fuchsia-400/40',
    glow: 'hover:shadow-fuchsia-500/30',
    difficulty: 2,
    domain: '표현',
    subCategory: '신체 부위별 창의 표현 (짝)',
    achievement: { code: '[4체03-02]', title: '움직임 요소에 따른 표현 탐색', desc: '움직임 요소에 따른 표현 방법을 탐색하고 시도한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    activityType: '짝',
    durationMinutes: 4,
    physicalActivity: true,
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '협동'
  },

  // ==========================================
  // 신규 차별화 미니게임 21종 (총 100종 라인업 완성)
  // 부족한 1~2학년군 및 생태형/전략형 스포츠 집중 보강
  // ==========================================
  {
    type: 'compass-azimuth',
    name: '나침반 방위각 마스터',
    emoji: '🧭',
    desc: '원형 다이얼을 드래그 회전하여 나침반 목표 방위각을 정확하게 조준!',
    color: 'from-amber-500 to-yellow-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '자연 탐험 (오리엔티어링 방위각)',
    achievement: { code: '[4체02-08]', title: '생태형 스포츠의 기본 기능 탐색', desc: '자연환경과 지형지물을 활용하는 생태형 스포츠의 기본 기능과 안전을 익힌다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'kayak-paddle',
    name: '급류 탈출 카약',
    emoji: '🛶',
    desc: '왼쪽, 오른쪽 노를 일정한 리듬으로 번갈아 저어 거센 급류를 탈출!',
    color: 'from-blue-600 to-cyan-700',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '수상 활동 (교차 리듬 패들링)',
    achievement: { code: '[4체02-07]', title: '생태형 여가 활동 실천', desc: '자연과 교감하는 생태형 여가 활동에 참여하며 안전 수칙을 준수한다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'wind-surf-balance',
    name: '바람을 타는 윈드서핑',
    emoji: '🏄',
    desc: '급변하는 돌풍에 맞서 서핑보드와 돛의 기울기를 미세 조절하여 수평 유지!',
    color: 'from-sky-500 to-indigo-600',
    border: 'border-sky-400/40',
    glow: 'hover:shadow-sky-500/30',
    difficulty: 3,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '바람 환경 적응 (에어로 밸런스)',
    achievement: { code: '[6체02-09]', title: '생태형 스포츠 도전과 적응', desc: '바람, 파도 등 자연 요소의 변화에 신체를 적응시키며 지속적으로 도전한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'tent-peg-hammer',
    name: '텐트 팩 해머링',
    emoji: '⛺',
    desc: '강풍 속 진자 조준선이 초록색 타격 구간에 올 때 망치로 팩을 쾅!',
    color: 'from-emerald-500 to-teal-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '캠핑·야외 활동 (팩 고정 임팩트)',
    achievement: { code: '[4체02-08]', title: '야외 생태 활동 도구 활용', desc: '야외 환경에서 안전하게 도구를 조작하고 캠핑 기본 지침을 익힌다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'trail-maze-run',
    name: '모험 트레일 러닝',
    emoji: '🏃‍♂️',
    desc: '바위와 가시덤불을 피해 굽이치는 산악 오솔길을 벽에 닿지 않고 쾌속 탈출!',
    color: 'from-amber-600 to-emerald-700',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '산악 트레일 (장애물 회피 내비게이션)',
    achievement: { code: '[4체02-07]', title: '자연 지형지물 극복 달리기', desc: '굴곡진 자연 코스에서 신체 중심을 제어하며 안전하게 이동한다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'alpine-glider',
    name: '알프스 활강 글라이더',
    emoji: '🪂',
    desc: '화면을 꾹 눌러 상승하고 손을 떼어 하강하며 협곡 속 상승 기류를 타자!',
    color: 'from-sky-600 to-blue-700',
    border: 'border-sky-400/40',
    glow: 'hover:shadow-sky-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '공중·활강 모험 (기류 호버링)',
    achievement: { code: '[6체02-09]', title: '자연 에너지 활용과 공간 지각', desc: '기류와 고도 변화를 지각하고 신체 균형 감각을 기른다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'campfire-breath',
    name: '생태 모닥불 호흡 릴랙스',
    emoji: '🔥',
    desc: '자연 속 깊고 편안한 호흡 리듬에 맞춰 온기를 불어넣고 심신을 이완!',
    color: 'from-orange-500 to-amber-600',
    border: 'border-orange-400/40',
    glow: 'hover:shadow-orange-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '생태 여가 휴식 (심호흡 이완)',
    achievement: { code: '[4체02-10]', title: '자연 속 휴식과 건강 회복', desc: '자연 환경 속에서 신체와 정서를 이완하고 바른 호흡 습관을 형성한다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'crevasse-jump',
    name: '빙판 크레바스 점프',
    emoji: '🧗',
    desc: '균열 거리(m)를 보고 알맞은 파워만큼 게이지를 충전하여 건너편 빙판에 착지!',
    color: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '생태형',
    subCategory: '빙판 모험 (거리 판단 차징 도약)',
    achievement: { code: '[6체02-08]', title: '생태 지형 극복 도전', desc: '지형 위험 요소를 인지하고 필요한 도약력을 조절하여 착지한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'slingshot-archery',
    name: '슬링샷 양궁 퍼펙트 텐',
    emoji: '🎯',
    desc: '시위를 뒤로 당겼다 놓으며 각도와 바람 저항을 계산해 과녁 정중앙 명중!',
    color: 'from-yellow-500 to-amber-600',
    border: 'border-yellow-400/40',
    glow: 'hover:shadow-yellow-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '투사체 표적 전략 (포물선 슬링샷)',
    achievement: { code: '[6체02-04]', title: '표적 투사 조작 및 힘 조절', desc: '거리와 바람 등 환경을 분석하여 알맞은 각도와 힘으로 표적을 공략한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'spike-block-wall',
    name: '스파이크 블로킹 월',
    emoji: '🏐',
    desc: '상대 스파이커의 3개 레인 공격 모션을 예측하여 2인 블로킹 벽을 세우자!',
    color: 'from-indigo-500 to-purple-600',
    border: 'border-indigo-400/40',
    glow: 'hover:shadow-indigo-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '네트형 수비 전략 (3레인 블로킹)',
    achievement: { code: '[6체02-05]', title: '네트형 스포츠 수비 전술', desc: '상대 공격 궤적을 예측하여 신속하게 블로킹 위치를 선점한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'base-running-decide',
    name: '야구/티볼 주루 판단',
    emoji: '⚾',
    desc: '외야수의 송구 속도와 주루 위치를 판독하여 질주, 슬라이딩, 귀루를 찰나에 결정!',
    color: 'from-amber-600 to-orange-700',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '필드형 주루 전략 (송구 판독 질주)',
    achievement: { code: '[6체02-06]', title: '필드형 스포츠 상황 판단과 주루', desc: '타구와 송구 상황을 순간적으로 판독하여 안전한 주루 플레이를 펼친다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'badminton-smash-rhythm',
    name: '셔틀콕 스매시 리듬',
    emoji: '🏸',
    desc: '낙하하는 셔틀콕이 하단 타격 상자(HIT BOX)에 닿는 순간 정확하게 스매시!',
    color: 'from-teal-500 to-emerald-600',
    border: 'border-teal-400/40',
    glow: 'hover:shadow-teal-500/30',
    difficulty: 1,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '네트형 타격 타이밍 (판정선 스매시)',
    achievement: { code: '[4체02-06]', title: '라켓 도구 조작과 타격 리듬', desc: '낙하하는 셔틀콕을 보고 알맞은 타이밍에 라켓을 휘둘러 득점한다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'tactical-grid-slide',
    name: '수비 포메이션 슬라이더',
    emoji: '🛡️',
    desc: '3x3 전술 보드에서 수비수를 전략적으로 배치하여 상대 침투 슛 코스 완벽 차단!',
    color: 'from-emerald-600 to-teal-700',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 3,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '영역형 공간 차단 (3x3 포메이션)',
    achievement: { code: '[6체02-05]', title: '영역형 스포츠 공간 차단 전술', desc: '상대 공격 경로를 예측하여 팀 수비 진형을 유기적으로 배치한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'sound-goalball',
    name: '골볼 소리 탐지 캐치',
    emoji: '🔔',
    desc: '눈을 감은 채 굴러오는 방울공 소리를 듣고 왼쪽/중앙/오른쪽으로 다이빙 블로킹!',
    color: 'from-purple-600 to-indigo-700',
    border: 'border-purple-400/40',
    glow: 'hover:shadow-purple-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '배리어프리 스포츠 (청각 방향 탐지)',
    achievement: { code: '[4체02-06]', title: '감각 통합과 포용적 스포츠', desc: '청각 신호에 집중하여 방향을 탐지하고 공감과 배려의 스포츠 정신을 기른다.' },
    grades: ['1~2학년', '3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'juggling-bounce-paddle',
    name: '저글링 바운스 컨트롤러',
    emoji: '🎾',
    desc: '떨어지는 2개의 공이 바닥에 닿지 않도록 하단 패들을 좌우로 조작해 연속 튕기기!',
    color: 'from-amber-500 to-yellow-600',
    border: 'border-amber-400/40',
    glow: 'hover:shadow-amber-500/30',
    difficulty: 2,
    domain: '스포츠',
    sportType: '전략형',
    subCategory: '다구 저글링 조작 (핸드아이 바운스)',
    achievement: { code: '[4체02-03]', title: '도구 활용 복합 조작 기술', desc: '움직이는 여러 물체의 궤적을 예측하고 도구로 연속하여 튕겨 올린다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'head-shoulders-knees',
    name: '머리 어깨 무릎 발 바디 비트',
    emoji: '🧢',
    desc: '머리-어깨-무릎-발! 제시되는 신체 부위 버튼을 노래하듯 신나게 터치!',
    color: 'from-pink-500 to-rose-600',
    border: 'border-pink-400/40',
    glow: 'hover:shadow-pink-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '기본 신체 인지 (머리 어깨 무릎 발)',
    achievement: { code: '연계 확인 필요', title: '신체 부위와 움직임 인식', desc: '자신의 신체 부위를 바르게 알고 리듬에 맞춰 신체 각 부분을 조절한다.' },
    grades: ['1~2학년'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'animal-hop-step',
    name: '동물 발자국 깡충 스텝',
    emoji: '🐾',
    desc: '토끼, 개구리, 캥거루 발자국 징검다리를 확인하고 알맞은 동물 버튼으로 깡충 도약!',
    color: 'from-emerald-500 to-teal-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '이동 움직임 발달 (동물 발자국 홉)',
    achievement: { code: '연계 확인 필요', title: '다양한 이동 움직임 탐색', desc: '동물의 움직임을 흉내 내며 홉, 점프 등 기초 이동 기술을 익힌다.' },
    grades: ['1~2학년'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'bicycle-pedal-crank',
    name: '자전거 크랭크 페달',
    emoji: '🚲',
    desc: '화면의 페달 크랭크를 손가락으로 시계 방향 뱅글뱅글 힘차게 연속 회전!',
    color: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '가동성 및 순발력 (원형 크랭크 페달)',
    achievement: { code: '연계 확인 필요', title: '신체 조작과 회전 운동', desc: '지속적인 원형 회전 운동을 통해 근지구력과 협응력을 기른다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'double-under-rope',
    name: '이단 줄넘기 더블 탭',
    emoji: '⚡',
    desc: '가상 줄넘기가 발밑을 통과하는 순간 따닥! 빠른 더블 탭으로 2단 쌩쌩이 성공!',
    color: 'from-yellow-500 to-amber-600',
    border: 'border-yellow-400/40',
    glow: 'hover:shadow-yellow-500/30',
    difficulty: 2,
    domain: '운동',
    subCategory: '도약 체력 (2단 쌩쌩이 줄넘기)',
    achievement: { code: '[4체01-02]', title: '순발력 및 도약 체력 증진', desc: '줄넘기 회전 속도에 맞춰 연속적인 도약 타이밍을 조절한다.' },
    grades: ['3~4학년군', '5~6학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'mirror-motion-invert',
    name: '거울 모드 동작 반전',
    emoji: '🪞',
    desc: '거울 속 친구의 손/발 동작을 마주보고 반전된 위치를 순간 포착하여 터치!',
    color: 'from-cyan-600 to-teal-700',
    border: 'border-cyan-400/40',
    glow: 'hover:shadow-cyan-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '신경 협응 및 공간 지각 (거울 모드 반전)',
    achievement: { code: '연계 확인 필요', title: '신체 좌우 방향 지각과 협응', desc: '거울 대칭 형태를 관찰하고 자신의 좌우 신체를 반전 인지하여 움직인다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  {
    type: 'seesaw-balance-tap',
    name: '균형 시소 버티기',
    emoji: '⚖️',
    desc: '공이 시소 밖으로 떨어지지 않도록 좌/우 펌프 버튼을 톡톡 조절해 중심 유지!',
    color: 'from-emerald-500 to-green-600',
    border: 'border-emerald-400/40',
    glow: 'hover:shadow-emerald-500/30',
    difficulty: 1,
    domain: '운동',
    subCategory: '비이동 평형성 (시소 중심 유지)',
    achievement: { code: '연계 확인 필요', title: '비이동 균형 감각 조절', desc: '기울어지는 물체의 중심을 파악하고 좌우 신체 조절력으로 평형을 유지한다.' },
    grades: ['1~2학년', '3~4학년군'],
    devices: ['스마트폰','태블릿 PC','데스크톱 PC'],
    playMode: '개인'
  },
  ...EXPRESSION_GAMES.map(eg => ({
    type: eg.id,
    recommendedDevice: EXPEDITION_BY_ID.get(eg.id)?.recommendedDevice,
    equipment: EXPEDITION_BY_ID.get(eg.id)?.equipment,
    name: eg.name,
    emoji: eg.emoji,
    desc: eg.desc,
    color: 'from-purple-500 to-indigo-600',
    border: 'border-purple-400/40',
    glow: 'hover:shadow-purple-500/30',
    difficulty: 2,
    domain: '표현' as const,
    subCategory: eg.subCategory,
    achievement: eg.achievement,
    grades: eg.grades,
    activityType: (eg.playMode === '협동' ? '모둠' : '개인') as '개인' | '짝' | '모둠',
    durationMinutes: 3,
    physicalActivity: true,
    devices: eg.devices,
    playMode: eg.playMode,
  })),
  ...Object.values(CURRICULUM_GAMES_META).map(cg => {
    let domain: '운동' | '스포츠' | '표현' = '운동';
    let color = 'from-cyan-600 to-blue-700';
    let border = 'border-cyan-400/40';
    let glow = 'hover:shadow-cyan-500/30';
    let sportType: '기술형' | '전략형' | '생태형' | undefined = undefined;

    if (cg.domain === '스포츠') {
      domain = '스포츠';
      color = 'from-amber-500 to-orange-700';
      border = 'border-amber-400/40';
      glow = 'hover:shadow-amber-500/30';
      sportType = '전략형';
    } else if (cg.domain === '표현') {
      domain = '표현';
      color = 'from-purple-500 to-pink-600';
      border = 'border-purple-400/40';
      glow = 'hover:shadow-purple-500/30';
    } else if (cg.domain === '안전') {
      domain = '표현';
      color = 'from-rose-600 to-red-700';
      border = 'border-rose-400/40';
      glow = 'hover:shadow-rose-500/30';
    }

    return {
      type: cg.id,
      name: cg.name,
      emoji: cg.emoji,
      desc: cg.target,
      color,
      border,
      glow,
      difficulty: 2,
      domain,
      sportType,
      subCategory: `${cg.domain} 교육과정 신규 특화 (${cg.code})`,
      achievement: {
        code: cg.code,
        title: cg.name,
        desc: cg.target,
      },
      grades: ['1~2학년', '3~4학년군', '5~6학년군'] as ('1~2학년' | '3~4학년군' | '5~6학년군')[],
      durationMinutes: Math.round(cg.duration / 60) || 1,
      physicalActivity: true,
      devices: ['스마트폰', '태블릿 PC', '데스크톱 PC'] as ('스마트폰' | '태블릿 PC' | '데스크톱 PC')[],
      playMode: '개인' as const,
    };
  }),
  // 교실에서 책상에 앉아 하는 공·도구 활동(3~6학년). 이름·준비물·규칙은 deskBallQuests에 한 번만 적는다.
  ...DESK_QUEST_IDS.map((type): GameDef => { const m = DESK_QUEST_META[type]; return {
    type, name: m.name, emoji: m.emoji, desc: m.description, color: 'from-amber-500 to-orange-700', border: 'border-amber-400/40', glow: 'hover:shadow-amber-500/30',
    difficulty: 2, domain: '스포츠', sportType: type === 'desk-beanbag-curling' ? '기술형' : '전략형', subCategory: m.subCategory, achievement: m.achievement,
    grades: ['3~4학년군', '5~6학년군'], spaces: m.spaces, devices: ['스마트폰', '태블릿 PC', '데스크톱 PC'], playMode: '협동',
  }; }),
];

/** 카드의 인원 표기를 준비물·활동 자료와 맞춘다: 준비물이 '모둠당'인 협동 활동은 모둠, 짝과 하는 끝동작 이어붙이기는 짝. */
const PLAYER_FIXES:Record<string,NonNullable<GameDef['activityType']>>={'space-occupier':'모둠','relay-mission-runner':'모둠','pass-gate-rescue':'모둠','exp-phone-50':'짝','exp-phone-49':'짝',...Object.fromEntries(DESK_QUEST_IDS.map(id=>[id,DESK_QUEST_META[id].people]))};
export const GAMES: GameDef[] = BASE_GAMES.map((game): GameDef => isQuestId(game.type) ? {
  ...game, name: QUEST_META[game.type].name, emoji: QUEST_META[game.type].emoji,
  desc: QUEST_META[game.type].description, achievement:{...game.achievement,title:QUEST_META[game.type].name,desc:QUEST_META[game.type].description}, physicalActivity: true, durationMinutes: 4, playMode: QUEST_META[game.type].team?'협동':'개인', activityType:QUEST_META[game.type].team?'짝':'개인',
  equipment: QUEST_META[game.type].equipment ?? game.equipment,
  safetyTips: [...(QUEST_META[game.type].safety ?? ['기기는 내려놓고 이동은 걷기로 해요.']), QUEST_META[game.type].alternative],
} : isSafetyLessonId(game.type)?{
  ...game,name:SAFETY_LESSONS[game.type].name,emoji:SAFETY_LESSONS[game.type].emoji,desc:SAFETY_LESSONS[game.type].description,
  subCategory:'안전 상황 학습',achievement:{code:'연계 확인 필요',title:'상황 판단과 도움 요청',desc:SAFETY_LESSONS[game.type].description},
  physicalActivity:false,durationMinutes:5,playMode:'개인',activityType:'개인',equipment:SAFETY_LESSONS[game.type].equipment,safetyTips:[SAFETY_LESSONS[game.type].boundary],
} : EXPRESSION_GAMES.some(e=>e.id===game.type)?(()=>{const e=EXPRESSION_GAMES.find(e=>e.id===game.type)!;return {...game,name:e.name,desc:e.desc,subCategory:e.subCategory,equipment:e.equipment,safetyTips:e.safetyTips,spaces:e.spaces};})() : game).map(game=>PLAYER_FIXES[game.type]?{...game,activityType:PLAYER_FIXES[game.type]}:game)
 // 1~2학년 점검에서 뺀 활동은 1~2학년 표시만 지운다(lowGradeReview).
 .map(game=>isNotForLow(game.type)?{...game,grades:reviewedGrades(game.type,game.grades)}:game);

export const AVAILABLE_GAMES=GAMES.filter(game=>isAvailableGame(game.type));

export const GRADE_GROUPS: { key: GradeGroup; label: string; badge: string; desc: string }[] = [
  { key: '전체', label: '전체 학년', badge: 'ALL', desc: '모든 학년군' },
  { key: '1~2학년', label: '1~2학년군', badge: '즐거운 생활', desc: '놀이·신체활동 통합' },
  { key: '3~4학년군', label: '3~4학년군', badge: '초등 중학년', desc: '기본 움직임·기초 체력' },
  { key: '5~6학년군', label: '5~6학년군', badge: '초등 고학년', desc: '체력 분석·전략 응용' },
];

export const PE_DOMAINS: {
  key: PeDomain2022;
  emoji: string;
  badge: string;
  color: string;
  activeBg: string;
  border: string;
  desc: string;
}[] = [
  {
    key: '전체',
    emoji: '🌟',
    badge: '전체 보기',
    color: 'text-slate-200',
    activeBg: 'bg-slate-700 text-white border-slate-500',
    border: 'border-slate-700',
    desc: '2022 개정 교육과정 전체 체육활동'
  },
  {
    key: '운동',
    emoji: '🏃',
    badge: '운동 영역',
    color: 'text-emerald-400',
    activeBg: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400 shadow-lg shadow-emerald-900/40',
    border: 'border-emerald-500/30',
    desc: '체력, 건강, 성장·발달, 생활 습관, 안전'
  },
  {
    key: '스포츠',
    emoji: '⚽',
    badge: '스포츠 영역',
    color: 'text-blue-400',
    activeBg: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-400 shadow-lg shadow-blue-900/40',
    border: 'border-blue-500/30',
    desc: '기술형 · 전략형 · 생태형 스포츠'
  },
  {
    key: '표현',
    emoji: '🎭',
    badge: '표현 영역',
    color: 'text-purple-400',
    activeBg: 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-purple-400 shadow-lg shadow-purple-900/40',
    border: 'border-purple-500/30',
    desc: '기본 움직임 표현, 스포츠·전통·현대 표현'
  },
];

export const SPORT_SUB_TYPES: { key: SportType; label: string; emoji: string }[] = [
  { key: '전체', label: '전체 스포츠', emoji: '🏆' },
  { key: '기술형', label: '기술형 (표적·기록·투기)', emoji: '🎯' },
  { key: '전략형', label: '전략형 (영역·필드·전략)', emoji: '🧠' },
  { key: '생태형', label: '생태형 (민속·환경·놀이)', emoji: '🌿' },
];

export const DEVICE_FILTERS: { key: DeviceFilter; label: string; emoji: string }[] = [
  { key: '전체', label: '전체 기기', emoji: '💻' },
  { key: '스마트폰', label: '스마트폰', emoji: '📱' },
  { key: '태블릿 PC', label: '태블릿 PC', emoji: '📟' },
  { key: '데스크톱 PC', label: '데스크톱 PC', emoji: '🖥️' },
];

export const PLAY_MODE_FILTERS: { key: PlayModeFilter; label: string; emoji: string }[] = [
  { key: '전체', label: '전체 형태', emoji: '🎮' },
  { key: '개인', label: '개인 게임', emoji: '👤' },
  { key: '협동', label: '협동 게임', emoji: '🤝' },
];

const KNOWN_PHYSICAL_TYPES = new Set([
  'space-occupier',
  'relay-mission-runner',
  'body-rhythm-orchestrator',
  'jump',
  'squat',
  'run',
  'plank',
  'stretch',
  'one_leg',
  'body_twist',
  'animal',
  'dance_pose',
  'red_green',
  'freeze',
  'punch',
  'arm_raise',
  'wave',
  'zigzag',
  'zone_touch',
  'open-space-tactician',
  'pass-gate-rescue',
  'dribble-rhythm',
  'rolling-curling',
  'posture-guardian',
  'pulse-detective',
  'head-shoulders-knees',
  'animal-hop-step',
  'bicycle-pedal-crank',
  'double-under-rope',
  'seesaw-balance-tap',
  'shuttle-run-beep',
  'agility-dot-drill',
  'step-mania-4lane',
  'cpr-compression-110',
  'water-rescue-throw',
  'taekwondo-counter-kick',
  'shadow-pose-sculpture',
  'partner-mirror-duet',
  'emotion-freeze-mime',
  'kayak-paddle',
  'wind-surf-balance',
  'target',
]);

export function isPhysicalActivityGame(game: GameDef): boolean {
  if (game.physicalActivity === true) return true;
  return KNOWN_PHYSICAL_TYPES.has(game.type);
}

/** Current activities do not authenticate physical performance with a sensor. */
export function hasAntiCheatSensor(_type: string): boolean { return false; }

