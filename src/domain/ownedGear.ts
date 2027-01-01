/**
 * 가진 준비물로 고르기: 학교에 있는 준비물을 체크하면, 그것만으로(또는 준비물 없이) 할 수 있는 활동만 보여 준다.
 * 활동의 준비물 칸(equipment) 글을 몇 가지 종류로 묶어 읽는다. 학생 정보는 다루지 않는다.
 */
import type { GameDef } from './gamesData';
import { isNoPrepItem } from './quickPicks';

export interface GearKind { id: string; label: string; emoji: string; pattern: RegExp }

/** 준비물 종류(체크 칸 순서). 표식은 종이·테이프로도 대신할 수 있어 맨 앞에 둔다. */
export const GEAR_KINDS: readonly GearKind[] = [
  { id: 'marker', label: '표식·콘·바닥 테이프', emoji: '🔶', pattern: /표식|콘|테이프|표적|발판|십자|자리 표시/ },
  { id: 'ball', label: '부드러운 공·풍선', emoji: '⚽', pattern: /공(?!간|용|동)|풍선|구명환/ },
  { id: 'beanbag', label: '콩주머니', emoji: '🫘', pattern: /콩주머니/ },
  { id: 'hoop', label: '훌라후프·바구니', emoji: '⭕', pattern: /후프|바구니/ },
  { id: 'cloth', label: '스카프·수건·끈', emoji: '🧣', pattern: /스카프|수건|보자기|리본|끈|천/ },
  { id: 'card', label: '카드·종이(인쇄)', emoji: '🃏', pattern: /카드|QR|그림|기록 종이|접을 (?:두꺼운 )?종이|신문지를 말아|지도/ },
  { id: 'furniture', label: '의자·책상·벽', emoji: '🪑', pattern: /의자|탁자|책상|벽(?! 앞| 테이프)/ },
  { id: 'racket', label: '라켓·셔틀', emoji: '🏸', pattern: /라켓|셔틀/ },
  { id: 'folk', label: '제기·장갑·집게', emoji: '🧤', pattern: /제기|장갑|집게/ },
  { id: 'cup', label: '종이컵', emoji: '🥤', pattern: /종이컵/ },
];
export const GEAR_IDS = GEAR_KINDS.map(kind => kind.id);
export const GEAR_KEY = 'physical_owned_gear_v1';

/** 준비물 한 줄을 '·'로 나눈 조각(괄호 안 '·'는 나누지 않는다). '선택:'으로 시작하는 조각은 없어도 된다. */
function parts(item: string): string[] {
  const out: string[] = []; let depth = 0, cur = '';
  for (const ch of item) {
    if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === '·' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(part => part.trim()).filter(part => part && !/^선택\s*:/.test(part));
}

/** 조각 하나에 필요한 준비물 종류. '공 또는 콩주머니'처럼 여럿이면 그중 하나만 있어도 된다. */
export function gearOptions(part: string): string[] {
  return GEAR_KINDS.filter(kind => kind.pattern.test(part)).map(kind => kind.id);
}

/** 활동에 필요한 준비물 묶음. 묶음마다 그중 하나만 있으면 된다. 빈 목록이면 따로 챙길 것이 없다. */
export function gearNeeds(game: Pick<GameDef, 'equipment'>): string[][] {
  const needs: string[][] = [];
  for (const item of game.equipment ?? []) {
    // '(없으면 빈손으로)'가 붙은 준비물은 없어도 할 수 있다.
    if (isNoPrepItem(item) || /없으면 빈손/.test(item)) continue;
    for (const part of parts(item)) {
      const options = gearOptions(part);
      if (options.length && !needs.some(n => n.join() === options.join())) needs.push(options);
    }
  }
  return needs;
}

/** 가진 준비물만으로 할 수 있는지. */
export function playableWith(game: Pick<GameDef, 'equipment'>, owned: ReadonlySet<string>): boolean {
  return gearNeeds(game).every(options => options.some(id => owned.has(id)));
}

/** 주소·저장 값(쉼표로 나눈 번호)을 아는 종류만 남겨 읽는다. */
export function parseGear(raw: unknown): string[] {
  const list = typeof raw === 'string' ? raw.split(',') : Array.isArray(raw) ? raw : [];
  return GEAR_IDS.filter(id => list.includes(id));
}
