/**
 * 빠른 추천: "5분 남았어요"처럼 지금 상황을 누르면 추천 활동 가운데 딱 3개를 골라 준다.
 * 순수 함수라 같은 상황·같은 차례(round)면 늘 같은 3개가 나온다. '다른 3개'는 round를 올린다.
 */
import type { GameDef } from './gamesData';
import { FEATURED_GAMES } from './featuredGames';
import { FIT_SPACES, activityFit } from './activityFit';
import { isMovementActivity } from './activityShelves';
import { activityGroup, type ActivityGroupId } from './activityGroups';

import { QUICK_PICK_COUNT, type QuickSituationId } from './quickSituations';
export { QUICK_PICK_COUNT, QUICK_SITUATIONS, type QuickSituation, type QuickSituationId } from './quickSituations';

const [CLASSROOM, GYM, FIELD] = FIT_SPACES;

/** 화면을 띄우는 기기 한 대(교사 화면·휴대폰·태블릿·거치 기기)는 '준비물'로 치지 않는다. */
const DEVICE_PART = /^(교사 화면|스마트폰|휴대폰|태블릿|거치한 기기|모둠별)\s*\d*\s*대?$/;
/** "준비물 없음", "별도 준비물 없음", "별도 도구 없이 표현", "스피커 선택"처럼 따로 챙길 것이 없다는 말. */
const NONE_PART = /(준비물|도구)\s*(없음|없이|필요\s*없)|^스피커\s*선택$|^선택$/;

/** 준비물 칸 한 줄이 '따로 챙길 물건 없음'인지. 괄호 안 설명은 빼고 '·'로 나눈 조각을 모두 본다. */
export function isNoPrepItem(item: string): boolean {
  const parts = item.replace(/\([^)]*\)/g, '').split('·').map(part => part.trim()).filter(Boolean);
  return parts.length > 0 && parts.every(part => DEVICE_PART.test(part) || NONE_PART.test(part));
}

/** 수업 전에 표식·공·카드 같은 물건을 따로 놓지 않아도 되는 활동인지. */
export function needsNoSetup(game: GameDef): boolean {
  const items = game.equipment ?? [];
  if (!items.length) return true;
  return items.every(isNoPrepItem);
}

/** 정리·이완 활동(몸을 데우거나 힘을 쓰는 날에는 빼요). */
const COOL_DOWN = /정리|이완/;
/** 비 오는 날에 빼는 묶음: 숨 고르기·스트레칭(정리·이완), 제자리에서 서서 버티기(균형·협응), 손 씻기·줄 서기 같은 습관 익히기(안전). */
const QUIET_GROUPS: readonly ActivityGroupId[] = ['calm', 'balance', 'safety'];
/** 묶음은 체력이지만 가만히 버티는 활동. */
const HOLD_IDS: readonly string[] = ['plank'];
/** 몸을 데우는 활동: 체력·심폐·순발력·민첩·이동·술래·체조·에어로빅·치어리딩·왕복 걷기. '강강술래'의 술래는 빼요. */
const WARM_UP = /체력|심폐|순발|민첩|이동|(?:^|[^강])강?술래|체조|에어로빅|치어리딩|왕복/;
/** 서로 알아 가는 활동: 협력·소통·협동·짝·파트너. */
const GET_TO_KNOW = /협력|소통|협동|짝|파트너/;

export function fitsSituation(game: GameDef, id: QuickSituationId): boolean {
  const fit = activityFit(game);
  // '5분 남았어요'는 지금 바로 시작해야 하니, 짧으면서 준비물을 놓을 필요가 없는 활동만 고른다.
  if (id === 'five') return fit.minutes <= 5 && needsNoSetup(game);
  if (id === 'classroom') return fit.spaces.includes(CLASSROOM);
  if (id === 'noprep') return needsNoSetup(game);
  const about = `${game.subCategory} ${game.name}`;
  // 비 오는 날: 밖에 못 나가 남은 힘을 교실에서 쓰는 날. 교실에서 되는 움직임 활동 가운데 정리·이완, 버티기, 습관 익히기, 표현 활동은 빼요.
  if (id === 'rain') return fit.spaces.includes(CLASSROOM) && isMovementActivity(game) && game.domain !== '표현' && !COOL_DOWN.test(about) && !QUIET_GROUPS.includes(activityGroup(game).id) && !HOLD_IDS.includes(game.type);
  // 추운 날: 10분 안에 끝나며 심장이 빨리 뛰는 활동(체력·민첩·이동·체조류)으로 몸을 데운다.
  if (id === 'cold') return isMovementActivity(game) && fit.minutes <= 10 && !COOL_DOWN.test(about) && WARM_UP.test(about);
  // 학기 초: 짝과 하거나 서로 말·몸짓을 주고받는 협동 활동으로 서로 알아 간다.
  if (id === 'newterm') return game.playMode === '협동' && (fit.people.includes('짝') || GET_TO_KNOW.test(about));
  return fit.spaces.includes(GYM) || fit.spaces.includes(FIELD);
}

/** 상황에 맞는 추천 활동 전체(추천 순서 그대로). */
export function situationPool(id: QuickSituationId, games: readonly GameDef[] = FEATURED_GAMES): GameDef[] {
  return games.filter(game => fitsSituation(game, id));
}

/**
 * 딱 3개를 고른다. round가 오를 때마다 다음 3개로 넘어가고, 끝에 닿으면 처음으로 돌아온다.
 * 맞는 활동이 3개보다 적으면 있는 만큼만 준다.
 */
export function quickPicks(id: QuickSituationId, round = 0, games: readonly GameDef[] = FEATURED_GAMES): GameDef[] {
  const pool = situationPool(id, games);
  if (pool.length <= QUICK_PICK_COUNT) return pool;
  const start = ((Math.max(0, Math.floor(round)) * QUICK_PICK_COUNT) % pool.length + pool.length) % pool.length;
  return Array.from({ length: QUICK_PICK_COUNT }, (_, i) => pool[(start + i) % pool.length]);
}
