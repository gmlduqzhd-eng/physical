import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

test('the manual has a table of contents and folding sections that open from links', () => {
  const src = read('src/presentation/Manual.tsx');
  const ids = [...src.matchAll(/<ManualFold id="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['game', 'moments', 'room', 'records', 'helpers', 'curriculum', 'devices', 'countdown', 'tips', 'expression', 'safety', 'player', 'settings', 'ready']);
  for (const id of ids) assert.match(src, new RegExp(`\\['${id}', '`), `${id} is in the contents`);
  assert.equal(src.match(/<\/ManualFold>/g)?.length, 14);
  assert.match(src, /data-manual-toc/);
  assert.match(src, /window\.location\.hash\.replace\(\/\^#manual-\/, ''\)/);
  assert.match(src, /addEventListener\('beforeprint', all\)/, 'printing shows every section');
  const css = read('src/presentation/Manual.css');
  assert.match(css, /\.manual-fold-body h3\{display:none\}/, 'the title is shown once, in the summary');
  assert.match(css, /\.manual-fold>summary\{[^}]*min-height:56px/);
});

test('no text under 14px on the play team chooser or the lesson brand; one name for the way home', () => {
  assert.match(read('src/presentation/components/fun/fun.css'), /\.fun-choice button small\{font-size:max\(\.78em,var\(--ui-text-1,14px\)\)/);
  assert.match(read('src/presentation/Readability.css'), /html\[data-design\] body \.forest-brand-name small\{font-size:14px\}/);
  const shell = read('src/presentation/LessonShell.tsx');
  assert.match(shell, /back === '\/' \? '처음으로'/); assert.doesNotMatch(shell, /'홈으로'/);
  assert.match(read('src/presentation/BoardEntry.tsx'), /backLabel="처음으로"/);
});
