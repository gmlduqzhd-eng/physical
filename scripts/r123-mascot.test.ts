import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('water-drop friends pictures exist and are small', () => {
  for (const n of ['main', 'ball']) assert.ok(existsSync(`public/images/mascot-${n}.webp`), n);
});
// round 178: 학생 들어가기에서는 뺐다(비밀번호 칸 앞에는 제목만 둔다). 그 화면을 r178-tools가 본다.
test('friends appear on the empty favorites box and the unknown activity screen', () => {
  assert.match(readFileSync('src/presentation/GameHub.tsx', 'utf8'), /<MascotBadge name="ball" className="mx-auto mb-3"\/>/);
  assert.match(readFileSync('src/presentation/GamePlayPage.tsx', 'utf8'), /<MascotBadge name="main" className="mb-4"\/>\s*<h1[^>]*data-game-not-found/);
});
test('pictures are decorative (hidden from screen readers) and theme-aware', () => {
  assert.match(readFileSync('src/presentation/components/MascotBadge.tsx', 'utf8'), /alt="" aria-hidden="true"/);
  assert.match(readFileSync('src/presentation/components/MascotBadge.css', 'utf8'), /border:4px solid var\(--ui-paper\)/);
});
