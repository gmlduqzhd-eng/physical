import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('phone activity cards stay short: name, one-line rule and meta; the open button shows with details', () => {
  const css = read('src/presentation/ActivityLibrary.css');
  const phone = css.slice(css.lastIndexOf('@media(max-width:640px){'));
  // 2026-12 첫 사용자 점검: 이름만으로는 무엇을 하는 활동인지 몰라, 접힌 카드에도 한 줄 설명을 남긴다(r151).
  assert.match(phone, /\.catalog-card-compact:not\(:has\(details\[open\]\)\) \.activity-oneline\{grid-column:1\/-1;min-height:0/);
  assert.doesNotMatch(phone, /\.activity-oneline\{display:none\}/);
  assert.match(phone, /\.catalog-card-compact:not\(:has\(details\[open\]\)\) \.card-action:has\(>\.card-open\)\{display:none\}/, "the picker's '이 활동 선택' button is never hidden");
  assert.match(phone, /\.activity-name-link\{display:flex;align-items:center;min-height:44px\}/);
  assert.match(phone, /\.hub-more\[data-open="no"\]>:not\(h2,\.hub-more-toggle\)\{display:none\}/);
  assert.match(css, /\.hub-more-toggle\{display:none\}/, 'wide screens always show the section');
});

test('the more section opens for anchor links; the series banner folds except on the mission stage', () => {
  const more = read('src/presentation/components/HubMoreSections.tsx');
  assert.match(more, /if \(target\?\.closest\('\[data-hub-more\]'\)\) setOpen\(true\);/);
  assert.match(more, /data-hub-more-toggle/);
  const sports = read('src/presentation/SportsClassroom.tsx');
  assert.match(sports, /const open=picked\?\?mission;/);
  assert.match(sports, /mission=\{id==='mission'\}/);
  assert.match(sports, /aria-expanded=\{open\}/);
});
