import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitQuestCue } from '../src/domain/questCueView';
import { activityMoveFigure } from '../src/domain/moveFigures';
import { makeMergedMovementRound, MERGED_MOVEMENT_IDS } from '../src/domain/mergedMovementVariants';

const read = (p: string) => readFileSync(p, 'utf8');
const quest = read('src/presentation/components/minigames/common/MovementQuest.tsx');
const questCss = read('src/presentation/components/minigames/common/MovementQuest.css');

test('신체 미션 신호는 동작만 크게, 고른 설정(앉아서·범위)은 작은 표시로 나눈다', () => {
  assert.deepEqual(splitQuestCue('새처럼 팔을 펴고 걷기 · 가까운 범위에서 해요'), { main: '새처럼 팔을 펴고 걷기', notes: ['가까운 범위에서'] });
  assert.deepEqual(splitQuestCue('앉아서 같은 순서·방향을 팔로 표현 · 좌우 물결 모양 연결 · 내게 편한 범위로 넓혀요'), { main: '좌우 물결 모양 연결', notes: ['앉아서 팔로 표현', '편한 범위로 넓혀서'] });
  assert.deepEqual(splitQuestCue('큰 걸음 · 편한 범위에서 연결'), { main: '큰 걸음', notes: ['편한 범위에서 이어서'] });
  assert.deepEqual(splitQuestCue('1번 섬 · 한 걸음 딛고 멈추기'), { main: '1번 섬 · 한 걸음 딛고 멈추기', notes: [] }, '설정이 아닌 글은 그대로');
  // 실제 통합 신체 미션: 기본 설정(여유 있게·가까운 범위)에서 큰 글씨가 설정 문구 없이 짧아진다.
  for (const id of MERGED_MOVEMENT_IDS) for (const seated of [false, true]) {
    const plan = makeMergedMovementRound(id, 0, { seated, gentle: true, practice: true, players: 2, seed: 1 });
    for (const cue of plan.cues) {
      const { main } = splitQuestCue(cue);
      assert.doesNotMatch(main, /가까운 범위에서 해요|내게 편한 범위로 넓혀요|^앉아서 같은 순서·방향을 팔로 표현/, `${id}: ${cue}`);
    }
  }
  assert.match(quest, /<strong className="mq-focus-cue" data-cue-length=\{[^\n]*\}>\{cueMain\}<\/strong>/, '큰 글씨는 동작만');
  assert.match(quest, /data-cue-notes>\{cueParts\.notes\.map/, '설정은 작은 표시로');
  assert.match(quest, /questSay\(variantId \? '' : gameId, cueMain,/, '읽어 줄 때도 동작만, 선생님 말로 바꿔 읽는다');
  assert.doesNotMatch(quest, /SpeechSynthesisUtterance/, '목소리는 다른 놀이와 같은 안내기를 쓴다');
});

test('남은 시간은 크게, 줄어드는 막대와 함께 보인다', () => {
  assert.match(questCss, /\.mq-focus-time\{font-size:clamp\(22px,4\.4vw,48px\)/);
  assert.doesNotMatch(questCss, /\.mq-focus-time\{font-size:clamp\(14px/, '예전 14px 시간 표시는 없다');
  assert.match(quest, /className="mq-time-bar"/);
  assert.match(questCss, /\.mq-focus-cue\[data-cue-length=long\]/, '긴 신호는 한 단계 작게 해 시간이 첫 화면에 남는다');
  const layout = read('src/presentation/components/minigames/common/ExpressionActivityLayout.tsx');
  assert.match(layout, /className="expression-time-bar"/);
  assert.match(read('src/presentation/components/minigames/common/ExpressionActivity.css'), /\.expression-now-timer\{[^}]*font-size:clamp\(28px,4vw,40px\)/);
});

test('표현 활동은 단계가 바뀌면 동작을 읽어 주고, 그릴 수 있는 동작은 그림을 붙인다', () => {
  const layout = read('src/presentation/components/minigames/common/ExpressionActivityLayout.tsx');
  assert.match(layout, /useVoiceCoach\(\)/);
  assert.match(layout, /!withVideo&&speak\(sayLine,true\)/, '영상과 함께 할 때는 음악과 겹치지 않게 읽지 않는다');
  assert.match(layout, /changed&&!first\)sfxChange\(\)/, '읽지 않을 때는 단계가 바뀌면 손뼉 한 번');
  assert.match(layout, /!showPoses&&!game\.joinChart&&!smallMovement&&<ActivityMoveFigure text=\{bigCue\}/, '그림 카드가 없을 때만 막대 사람');
  assert.deepEqual(activityMoveFigure('작게 웅크려 씨앗이 돼요'), { kind: 'body', pose: 'squat' });
  assert.equal(activityMoveFigure('1번 친구, 기둥 자세로 멈춰요'), null, '역할·장면 신호는 그리지 않는다');
  assert.equal(activityMoveFigure('세 동작 다음에 옆걸음을 붙여요.'), null, '여러 동작을 잇는 설명은 그리지 않는다');
});

test('신체 미션 자세 신호(한 발 서기·무릎 짚기)에도 그림이 붙는다', () => {
  assert.deepEqual(activityMoveFigure('왼쪽 발로 지지 · 다른 발은 살짝 들기 · 팔 옆으로'), { kind: 'body', pose: 'oneLeg', side: 'L' });
  assert.deepEqual(activityMoveFigure('오른쪽 발로 지지 · 다른 발은 발끝 대기 · 팔 앞으로'), { kind: 'body', pose: 'oneLeg', side: 'R' });
  assert.deepEqual(activityMoveFigure('무릎은 편히 닿는 범위로 가리키기 · 가까운 범위에서 해요'), { kind: 'body', pose: 'kneeTap' });
  assert.equal(activityMoveFigure('머리와 어깨를 편히 가리키기 · 가까운 범위에서 해요'), null, '머리·어깨 짚기는 팔 뻗기 그림과 달라 그리지 않는다');
});

test('원정대 진행 중에는 신호와 시간만 남기고, 나머지는 일시정지에서 보인다', () => {
  const exp = read('src/presentation/components/minigames/expedition/ExpeditionActivity.tsx');
  assert.match(exp, /const focusPlay=\['active','countdown','preview'\]\.includes\(phase\)&&!paused;/);
  assert.match(exp, /\{!focusPlay&&<details className="expedition-roles">/);
  assert.match(exp, /\{!focusPlay&&<button onClick=\{\(\)=>\{stop\(\);setPaused\(false\);setResumeAvailable/, '하는 방법 바꾸기는 멈췄을 때만');
  assert.match(exp, /plan&&!practicing&&!focusPlay&&phase!=='ready'&&phase!=='tutorial'&&<div className="activity-brief"><button onClick=\{\(\)=>save\('rest'\)\}>/, '쉬기·지켜보기 기록은 멈췄을 때만');
  assert.match(exp, /‘일시정지’를 누르면 나와요/, '어디서 찾는지 알려 준다');
});

test('반 전체 진행(휴대폰 너비)의 머리줄은 2줄로 줄인다', () => {
  const css = read('src/presentation/components/minigames/common/PhonePlay.css');
  const block = css.slice(css.indexOf('@media (max-width:600px){\n html:not([data-tv-mode="on"]) .phone-class .pc-head{gap:8px}'));
  assert.ok(block.length > 0, '휴대폰 너비 규칙이 있다');
  assert.match(block, /\.pc-head \.pp-eyebrow\{display:none\}/);
  assert.match(block, /\.pc-head \.pc-tv\{order:4;font-size:0;gap:0;min-width:44px/, 'TV 단추는 그림만, 누르는 크기는 44px');
  assert.match(block, /\.tv-voice-label,[^{]*\.tv-voice-more-text\{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect\(0 0 0 0\)/, '음성 단추 이름은 화면에서만 숨기고 읽기 도구에는 남긴다');
});
