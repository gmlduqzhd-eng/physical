// 휴대폰 줄바꿈: 표는 이름 한 줄·숫자 한 줄로, 제목은 붙어 있어야 할 말끼리 묶고, 화살표만 다음 줄로 넘어가지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MAX_KEEP, lineChunks } from '../src/domain/lineChunks.ts';
import { KeepTogether } from '../src/presentation/components/KeepTogether.tsx';
import { GAMES } from '../src/domain/gamesData.ts';

Object.assign(globalThis, { React });
const kept = (text: string) => lineChunks(text).filter(c => c.keep).map(c => c.text);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : []);

test('붙어 있어야 할 말은 한 덩어리로 묶는다', () => {
  assert.deepEqual(kept('🥁 하나씩 더하는 신체 합주'), ['🥁 하나씩']);
  assert.deepEqual(kept('출동! 할 때만 움직이기'), ['할 때만']);
  assert.deepEqual(kept('발 모양 세 가지 기억'), ['세 가지']);
  assert.deepEqual(kept('파트너 로봇 연구소 · 몸으로 하는 코딩'), ['연구소 ·']);
  assert.deepEqual(kept('인원이 적을 때'), ['적을 때']);
  assert.deepEqual(kept('기록 안 한 판 반응'), ['안 한 판']);
  assert.deepEqual(kept('쉬는 시간·다른 앱'), ['시간·다른']);
  assert.deepEqual(kept('우리 반 보스전'), []);
  // 수를 세는 말이 아닌 곳은 묶지 않는다.
  assert.deepEqual(kept('공을 한쪽으로 모아요'), []);
});

test('글자는 바꾸지 않고, 묶은 덩어리는 좁은 칸에도 들어간다', () => {
  for (const text of [...GAMES.flatMap(g => [g.name, g.desc]), '', ' ', '가 · 나 · 다', '· 앞', '앞·옆 갔다 오기', '교실·체육관·강당·운동장', '긴낱말이라서묶으면안돼요 · 뒤']) {
    const chunks = lineChunks(text);
    assert.equal(chunks.map(c => c.text).join(''), text);
    for (const c of chunks) if (c.keep) assert.ok([...c.text].length <= MAX_KEEP, c.text);
  }
});

test('묶을 말이 없으면 글만, 있으면 span 하나로 감싼다', () => {
  const html = (text: string) => renderToStaticMarkup(createElement(KeepTogether, { children: text }));
  assert.equal(html('우리 반 보스전'), '우리 반 보스전');
  assert.equal(html('발 모양 세 가지 기억'), '<span>발 모양 <span class="keep-together">세 가지</span> 기억</span>');
});

test('우리 반 기록과 학기 정리 표는 휴대폰에서 이름 아래에 숫자를 모은다', () => {
  const css = read('../src/presentation/ClassProgressPage.css');
  assert.match(css, /@media screen and \(max-width:640px\)\{\s*\.cp-count-table,/);
  assert.match(css, /\.cp-count-table tbody th\{flex:1 0 100%/);
  for (const path of ['../src/presentation/ClassProgressPage.tsx', '../src/presentation/components/TermSummaryTab.tsx']) {
    const source = read(path), at = source.indexOf('cp-count-table');
    assert.ok(at > 0, path);
    const body = source.slice(source.indexOf('<tbody>', at), source.indexOf('</tbody>', at));
    assert.equal((body.match(/<td\b/g) ?? []).length, (body.match(/<td\b[^>]*data-label=/g) ?? []).length, path + ': 머리글이 없는 숫자 칸');
  }
});

test('링크와 단추 끝의 화살표는 앞말과 함께 넘어간다', () => {
  const root = new URL('../src', import.meta.url).pathname;
  const loose = files(root).filter(f => / →<\/(?:Link|button|AppLink|a)>/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(loose, [], '‘ →’ 대신 ‘&nbsp;→’로 적어요');
});

test('공통 줄바꿈 규칙은 한 줄 말줄임을 풀지 않는다', () => {
  const css = read('../src/presentation/LineWrap.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /text-wrap-style:pretty/);
  assert.doesNotMatch(css, /text-wrap:/, 'text-wrap은 white-space:nowrap까지 바꿔 .truncate가 여러 줄이 돼요');
  assert.match(css, /@media screen and \(max-width:900px\)/, 'PC·TV·인쇄는 그대로 둬요');
});

test('남은 시간은 두 줄로 갈라지지 않는다', () => {
  assert.match(read('../src/presentation/ClassTools.css'), /\.tools-countdown strong\{white-space:nowrap\}/);
});
