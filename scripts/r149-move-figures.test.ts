import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHONE_PLAYS } from '../src/domain/phonePlayCatalog';
import { phoneRoundCues, phoneTeamMotion, phoneRoles } from '../src/domain/phonePlayProgression';
import { adaptClassicPlay, fitGroupCues, isClassicPlay } from '../src/domain/phonePlayClassicsMode';
import { classRoundView, deviceMemorySignals } from '../src/domain/phoneClassMode';
import { moveFigures, noFigureReason, moveHint, activityMoveFigure } from '../src/domain/moveFigures';
import { EXPEDITION_GAMES } from '../src/domain/expeditionGames';
import { createExpeditionRound } from '../src/domain/expeditionRules';

const read = (p: string) => readFileSync(p, 'utf8');
const LEVELS = ['기본 방법', '쉬운 방법', '추가 도전'] as const;

/** 폰 놀이가 진행 중 크게 보여 줄 수 있는 모든 신호 글(기기 1대·반 전체, 세 방법, 세 과제, 인원, 섞기). */
function phoneSignalTexts() {
  const map = new Map<string, Set<string>>();
  const add = (t: string, id: string) => { if (!t) return; (map.get(t) ?? map.set(t, new Set()).get(t)!).add(id); };
  for (const src of PHONE_PLAYS) {
    const min = src.players === '혼자' ? 1 : src.players === '짝' ? 2 : 3, max = src.players === '모둠' ? 6 : min;
    for (const level of LEVELS) for (let round = 0; round < 3; round++) {
      for (let players = min; players <= max; players++) {
        const p = adaptClassicPlay(src, level === '쉬운 방법', players);
        if (p.kind === 'memory' && p.id !== 'phone-play-003') { for (const c of deviceMemorySignals(p, round, level).cues) add(c, p.id); continue; }
        if (p.kind === 'team' && !isClassicPlay(p.id)) { add(p.id === 'phone-play-008' ? phoneRoles(p, players, round).map(r => `${r.seat}번 ${r.role}`).join(' · ') : phoneTeamMotion(p, round), p.id); continue; }
        for (const c of fitGroupCues(p, phoneRoundCues(p, round, level, p.kind === 'create' ? p.cues.slice(0, 2) : [], 'core'), players)) add(p.id === 'phone-play-003' ? '새 신호: ' + c + ' · 앞 신호의 동작을 해요' : c, p.id);
      }
      for (let seed = 0; seed < 6; seed++) for (const c of classRoundView(src, round, level, false, seed).cues) add(c, src.id);
    }
  }
  return map;
}

test('폰 놀이의 모든 신호는 동작 그림이 있거나, 그림을 붙이지 않는 까닭이 정해져 있다', () => {
  const texts = phoneSignalTexts();
  assert.ok(texts.size > 300, `신호 글을 충분히 모았다 (${texts.size})`);
  const missing: string[] = [];
  let drawn = 0;
  for (const [t, ids] of texts) {
    if (moveFigures(t).length) drawn++;
    else if (!noFigureReason(t)) missing.push(`${t} (${[...ids].join(',')})`);
  }
  assert.deepEqual(missing, [], '새 신호를 넣으면 moveFigures 규칙이나 NO_FIGURE 까닭을 함께 넣어요');
  assert.ok(drawn / texts.size > 0.7, `대부분의 신호에 그림이 있다 (${drawn}/${texts.size})`);
});

test('기억 놀이(기기 1대)는 진행 중 과제 이름이 아니라 실제 동작을 보여 주고, 추가 도전에서만 가린다', () => {
  for (const id of ['phone-play-015', 'phone-play-019', 'phone-play-044', 'phone-play-066', 'phone-play-077']) {
    const src = PHONE_PLAYS.find(p => p.id === id)!;
    const p = adaptClassicPlay(src, false, src.players === '혼자' ? 1 : 2);
    for (let round = 0; round < 3; round++) {
      const shown = deviceMemorySignals(p, round, '기본 방법');
      assert.ok(shown.cues.length >= 3, `${id} 신호가 여러 개`);
      for (const c of shown.cues) {
        assert.notEqual(c, p.rounds[round], `${id} 과제 이름(${p.rounds[round]})만 보여 주지 않는다`);
        assert.ok(moveFigures(c).length > 0, `${id} '${c}'에 그림이 있다`);
      }
      const hidden = deviceMemorySignals(p, round, '추가 도전');
      assert.ok(hidden.cues.every(c => /^\d번째 동작!$/.test(c)), `${id} 추가 도전은 순서만 알려 준다`);
      assert.ok(hidden.cues.every(c => moveFigures(c).length === 0 && noFigureReason(c)), `${id} 가린 순서에는 그림(정답)을 붙이지 않는다`);
    }
  }
  const echo = PHONE_PLAYS.find(p => p.id === 'phone-play-014')!;
  const back = deviceMemorySignals(adaptClassicPlay(echo, false, 2), 0, '기본 방법').cues;
  assert.ok(back.some(c => c.startsWith('거꾸로: ')), '거꾸로 놀이는 거꾸로 할 동작을 보여 준다');
});

test('발 모양·발끝 그리기·뒤꿈치 신호는 위에서 본 발자국·길 그림으로 그린다', () => {
  assert.deepEqual(moveFigures('두 발 나란히')[0].figure, { kind: 'feet', feet: 'together' });
  assert.deepEqual(moveFigures('오른발 살짝 앞')[0].figure, { kind: 'feet', feet: 'rightFront' });
  assert.deepEqual(moveFigures('오른발 끝으로 반원')[0].figure, { kind: 'path', foot: 'R', path: 'semicircle' });
  assert.deepEqual(moveFigures('왼발 끝으로 동그라미')[0].figure, { kind: 'path', foot: 'L', path: 'circle' });
  assert.deepEqual(moveFigures('오른발 뒤꿈치 들기')[0].figure, { kind: 'heel', heel: 'rightUp' });
  assert.deepEqual(moveFigures('제자리 두 걸음')[0].figure, { kind: 'body', pose: 'march' }, '제자리 걸음은 앞으로 나가는 그림이 아니다');
  // 짝과 견주는 신호·약속 신호는 한 자세로 그리면 틀린 동작이 된다.
  for (const t of ['같은 높이로!', '쉿!']) { assert.equal(moveFigures(t).length, 0, t); assert.ok(noFigureReason(t), t); }
});

test('추상적인 신호에는 "몸으로:" 풀이 한 줄이 있다', () => {
  for (const t of ['좁게!', '넓게!', '편하게!', '같은 높이로!']) assert.ok(moveHint(t), t);
  assert.match(moveHint('2번째 동작!')!, /2번째 동작을 기억/);
  assert.match(moveHint('거꾸로 3번째!')!, /거꾸로/);
  assert.equal(moveHint('두 발 나란히'), null, '이미 동작이 적힌 신호에는 풀이를 덧붙이지 않는다');
});

test('원정대 박자 신호·신체 미션은 몸 동작 하나로 그릴 수 있을 때만 그림을 붙인다', () => {
  assert.deepEqual(activityMoveFigure('팔 위'), { kind: 'body', pose: 'armsUp' });
  assert.deepEqual(activityMoveFigure('왼발 앞'), { kind: 'feet', feet: 'leftFront' });
  assert.deepEqual(activityMoveFigure('초록 ● · 옆걸음'), { kind: 'feet', feet: 'stepSide' });
  assert.deepEqual(activityMoveFigure('새처럼 팔을 펴고 걷기 · 가까운 범위에서 해요'), { kind: 'body', pose: 'armsSide' });
  // 가는 곳·도구·앉은 자세 안내는 그림 대신 글로 둔다.
  for (const t of ['노랑 ■ 콘까지 발로 공 몰기', '1번 친구 → 2번 섬으로 걷기', '편하게 앉아 쉬기', '멈춤', '앉아서 같은 순서·방향을 팔로 표현 · 새처럼 팔을 펴고 걷기 · 가까운 범위에서 해요'])
    assert.equal(activityMoveFigure(t), null, t);
  // 실제 박자 놀이(S16 팔 신호)는 매 박자 그림이 있다.
  const beatGame = EXPEDITION_GAMES.find(g => g.kind === 'B' && createExpeditionRound(g, 0, 2, () => 0.3).steps.some(s => s.beats?.includes('팔 위')));
  assert.ok(beatGame, '팔 박자 놀이가 있다');
  const beats = createExpeditionRound(beatGame!, 0, 2, () => 0.3).steps.find(s => s.beats)!.beats!;
  assert.ok(beats.every(b => activityMoveFigure(b)), `박자 신호마다 그림 (${beats.join(',')})`);
});

test('진행 화면이 그림·풀이를 실제로 그린다', () => {
  const device = read('src/presentation/components/minigames/common/PhonePlay.tsx');
  assert.match(device, /deviceMemorySignals\(p,round,level\)/, '기기 1대 기억 놀이는 동작 신호를 쓴다');
  assert.match(device, /<MoveFigures text=\{bigCue\}/, '큰 신호 위에 그림');
  assert.match(device, /data-move-hint>몸으로: \{hint\}/, '몸으로 풀이 줄');
  assert.match(device, /data-move-list>.*<MoveFigures text=\{c\} size=\{36\}/s, '시작 전 동작 목록에 작은 그림');
  const tv = read('src/presentation/components/minigames/common/PhonePlayClass.tsx');
  assert.match(tv, /<MoveFigures text=\{big\}/, '반 전체(TV) 진행에도 그림');
  assert.match(tv, /pc-move-hint/, '반 전체 진행에도 풀이 줄');
  assert.match(read('src/presentation/components/minigames/expedition/ExpeditionActivity.tsx'), /<ActivityMoveFigure text=\{current\.beats\?current\.beats\[beat\]:current\.title\}/);
  assert.match(read('src/presentation/components/minigames/common/MovementQuest.tsx'), /<ActivityMoveFigure text=\{cueParts\.main\}/);
  const css = read('src/presentation/components/MoveFigure.css');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, '그림 색은 글자색·--ui 토큰만 쓴다');
});
