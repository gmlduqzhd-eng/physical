import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {fitsSituation,isNoPrepItem,needsNoSetup} from '../src/domain/quickPicks';
import {QUICK_SITUATIONS,type QuickSituationId} from '../src/domain/quickSituations';
import {cssOf,nodesOf,renderPage,styleOf} from './home-for-test';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {activityFit} from '../src/domain/activityFit';

const read=(path:string)=>readFileSync(path,'utf8');
/** 상황 단추를 눌렀을 때 추천 활동 가운데 남는 것. */
const situationPool=(id:QuickSituationId)=>FEATURED_GAMES.filter(g=>fitsSituation(g,id));

test('equipment lines that say there is nothing to set up count as no-prep; real gear does not',()=>{
 for(const line of ['교사 화면 1대(TV·전자칠판)','준비물 없음','스마트폰 1대 · 별도 준비물 없음','거치한 기기 1대 · 별도 도구 없이 표현','모둠별 1대 · 스피커 선택'])assert.ok(isNoPrepItem(line),line);
 for(const line of ['바닥 표식 3개(왼쪽·가운데·오른쪽, 1~2m 간격) · 코스 1개당','모둠별 1대 · 탐사 지점 QR 3장','부드러운 공 1개 · 짝당','상황 카드','콩주머니 3개(없으면 부드러운 공) · 1인당'])assert.ok(!isNoPrepItem(line),line);
});

test('준비물 없이 includes the signature and expression activities that need no gear, and nothing with gear',()=>{
 const pool=situationPool('noprep').map(g=>g.type);
 for(const id of ['sig-signal-captain','sig-boss-raid','sig-move-bingo','sig-mirror-pair','sig-memory-relay','sig-stage-show','musical_freeze','seed_sprout','weather_dance','cheerleading_team','ganggangsullae','taebo_fitness'])assert.ok(pool.includes(id),id);
 for(const g of situationPool('noprep'))assert.ok(needsNoSetup(g),g.type);
 for(const id of ['target','zigzag','exp-phone-03','expedition-map','cpr-compression-110'])assert.ok(!pool.includes(id),id);
});

test('5분 남았어요 only offers short activities that need no setup; every situation has several to choose from',async()=>{
 const pool=situationPool('five');
 assert.ok(pool.length>3);
 for(const g of pool){assert.ok(activityFit(g).minutes<=5,g.type);assert.ok(needsNoSetup(g),g.type);}
 // round 178: 셋씩 돌려 보여 주던 상자를 없애고 목록이 바로 그 상황의 활동만 남긴다. 겹치지 않고, 하나도 빠지지 않는다.
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 for(const s of QUICK_SITUATIONS){
  const cards=nodesOf(await renderPage(createElement(ActivityLibrary),`/hub?situation=${s.id}`)).filter(n=>'data-game-card' in n.attrs).map(n=>n.attrs['data-game-card']);
  assert.ok(situationPool(s.id).length>3,s.id);assert.deepEqual(cards,situationPool(s.id).slice(0,12).map(g=>g.type),s.id);assert.equal(new Set(cards).size,cards.length);
 }
});

test('text size zooms page content instead of only the root font size, and leaves game arenas alone',()=>{
 const css=read('src/presentation/components/DisplayButtons.css');
 assert.doesNotMatch(css,/html\[data-text-scale="(large|xlarge)"\]\{font-size/,'root font size no longer changes (rem text would grow twice inside zoom)');
 assert.match(css,/data-text-scale="large"\] main:not\(\.fun-intro,\.fun-arena,\.phone-class\):not\(:has\(\.fun-intro,\.fun-arena,\.phone-class,\.gameplay-content\)\)\{zoom:1\.125\}/);
 assert.match(css,/data-text-scale="xlarge"\] main:not[^{]*\{zoom:1\.25\}/);
 // 기기 정보 지우기를 누르면 화면 보기 설정도 바로 돌아온다.
 assert.match(read('src/application/displayPrefs.ts'),/physical-device-cleared/);
});

test('hub quick picks show the pressed choice, details stay in place, and long rules may use a third line when text is larger',async()=>{
 const css=cssOf('src/presentation/ActivityLibrary.tsx'),{ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 const buttons=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub?situation=rain')).filter(n=>'data-quick-situation' in n.attrs);
 assert.equal(buttons.length,QUICK_SITUATIONS.length);
 for(const b of buttons)for(const dark of [false,true])assert.equal(styleOf(css,b,'background','',dark).at({width:1366,height:768})==='var(--ui-action)',b.attrs['data-quick-situation']==='rain',`${b.text} ${dark?'어두운':'밝은'} 화면`);
 const hub=read('src/presentation/ActivityLibrary.css');
 assert.match(hub,/\.grid\.three\{gap:22px;align-items:start\}/);
 assert.doesNotMatch(hub,/details\.activity-card-more\[open\]\{flex:1 1 100%\}/);
 assert.match(hub,/data-text-scale="large"\],\[data-text-scale="xlarge"\]\) [^{]*\.activity-oneline\{-webkit-line-clamp:3\}/);
});

test('old home anchors still lead to the hub, and the colours used there follow light and dark mode',()=>{
 const home=read('src/presentation/UnifiedHomePage.tsx');
 // round 116: 빠른 추천은 활동 찾기에만 있고, 예전 자리표는 활동 찾기로 보낸다. round 178: 거기 있던 '더 찾기'는 머리글 '더보기'가 되었다(자리표로 여는 일은 r178-more가 본다).
 assert.doesNotMatch(home,/<QuickPicks/);
 assert.match(read('src/presentation/ActivityLibrary.tsx'),/<QuickPicks chosen=/);
 assert.match(home,/isMoreAnchor\(hash\)\) navigate\(`\/hub\$\{hash\}`/);
 assert.doesNotMatch(home,/useState\(\(\) => typeof window !== 'undefined' && window\.location\.hash\.length > 1\)/);
 // 1분 안내의 '세 순간' 카드는 밝기에 따라 바뀌는 공용 색을 써서 어두운 화면에서도 읽힌다.
 const cards=read('src/presentation/EntryCards.css'),dark=read('src/presentation/ui.css').match(/html\.dark-theme[^{]*\{[^}]*\}/)?.[0]??'';
 assert.match(cards,/\.entry-moments li\{[^}]*background:var\(--e-paper\)/);assert.match(cards,/\.entry-moments li a\{[^}]*color:var\(--e-ink\)/);
 assert.match(cards,/--e-paper:var\(--ui-paper,/);assert.match(cards,/--e-ink:var\(--ui-ink,/);
 assert.match(dark,/--ui-paper: #202224;/);assert.match(dark,/--ui-ink: #[c-f][0-9a-f]{5};/);
 assert.match(read('src/presentation/PrivacyPage.tsx'),/지난번에 한 활동.*최대 8개.*TV 모드·글씨 크기/);
});
