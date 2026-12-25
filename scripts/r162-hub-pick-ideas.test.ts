import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES,type GameDef} from '../src/domain/gamesData';
import {QUICK_SITUATIONS,orderedSituations,parseHubSituation,seasonalSituation} from '../src/domain/quickSituations';
import {createElement} from 'react';
import {nodesOf,renderPage} from './home-for-test';
import {fitsSituation} from '../src/domain/quickPicks';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {activityFit} from '../src/domain/activityFit';
import {isMovementActivity} from '../src/domain/activityShelves';
import {GEAR_KINDS,gearNeeds,gearOptions,parseGear,playableWith} from '../src/domain/ownedGear';
import {doneSet,parseDoneMarks,toggledMarks} from '../src/application/doneActivities';
import {parseScreenScores,SCREEN_MINUTES} from '../src/domain/classScreen';
import {routeTitle} from '../src/domain/routeTitles';

const read=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const game=(type:string)=>AVAILABLE_GAMES.find(g=>g.type===type)!;
const fake=(equipment:string[]):Pick<GameDef,'equipment'>=>({equipment});

/** 상황 단추를 눌렀을 때 추천 활동 가운데 남는 것. */
const situationPool=(id:'rain'|'cold'|'newterm')=>FEATURED_GAMES.filter(g=>fitsSituation(g,id));

test('날씨·계절 상황: 비 오는 날·추운 날·학기 초에 맞는 추천 활동이 넉넉하다', async () => {
  const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
  for (const id of ['rain','cold','newterm'] as const) {
    const pool=situationPool(id);
    assert.ok(pool.length>3,`${id}: ${pool.length}개`);
    // 주소로 열어도(단추를 눌러도 같은 주소다) 그 상황의 활동만 나온다.
    const cards=nodesOf(await renderPage(createElement(ActivityLibrary),`/hub?situation=${id}`)).filter(n=>'data-game-card' in n.attrs).map(n=>n.attrs['data-game-card']);
    assert.deepEqual(cards,pool.slice(0,12).map(g=>g.type));
  }
  for (const g of situationPool('rain')) {
    assert.ok(activityFit(g).spaces.includes('교실'),`${g.name}: 비 오는 날은 교실에서`);
    assert.ok(isMovementActivity(g),`${g.name}: 몸을 움직이는 활동`);
    assert.doesNotMatch(`${g.subCategory} ${g.name}`,/정리|이완/);
  }
  for (const g of situationPool('cold')) {
    assert.ok(activityFit(g).minutes<=10,`${g.name}: 추운 날은 10분 안에`);
    assert.doesNotMatch(`${g.subCategory} ${g.name}`,/정리|이완/);
  }
  for (const g of situationPool('newterm')) assert.equal(g.playMode,'협동',`${g.name}: 학기 초는 함께 하는 활동`);
  // 정리·이완 활동(점점 작아지는 팔 물결)은 몸을 데우는 날에 나오지 않는다.
  const calm=AVAILABLE_GAMES.find(g=>/정리·이완/.test(g.subCategory));
  if (calm) { assert.equal(fitsSituation(calm,'cold'),false); assert.equal(fitsSituation(calm,'rain'),false); }
});

test('이맘때 상황을 맨 앞에 두고, 주소의 상황 값은 아는 것만 받는다', () => {
  assert.equal(seasonalSituation(12),'cold');assert.equal(seasonalSituation(1),'cold');assert.equal(seasonalSituation(2),'cold');
  assert.equal(seasonalSituation(7),'rain');assert.equal(seasonalSituation(3),'newterm');assert.equal(seasonalSituation(5),null);
  assert.equal(orderedSituations(12)[0].id,'cold');
  assert.equal(orderedSituations(5),QUICK_SITUATIONS);
  assert.equal(orderedSituations(12).length,QUICK_SITUATIONS.length);
  assert.equal(parseHubSituation('rain'),'rain');assert.equal(parseHubSituation('<x>'),null);assert.equal(parseHubSituation(null),null);
  // round 178: 상황 단추 일곱 개가 모두 목록을 거르고 주소에 남는다.
  for (const {id} of QUICK_SITUATIONS) assert.equal(parseHubSituation(id),id);
  const picks=read('src/presentation/components/QuickPicks.tsx');
  assert.match(picks,/orderedSituations\(new Date\(\)\.getMonth\(\) \+ 1\)/);
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/!situation \|\| fitsSituation\(g,situation\)/);
  assert.match(hub,/<QuickPicks chosen=\{situation\} onChoose=\{id=>updateFilter\('situation',id\?\?''\)\}/);
});

test('가진 준비물로만: 체크한 준비물(또는 준비물 없이)로 할 수 있는 활동만 남는다', () => {
  assert.deepEqual(gearNeeds(fake(['별도 준비물 없음'])),[]);
  assert.deepEqual(gearNeeds(fake(['부드러운 공 1개 · 모둠당','출발·도착 표식 2개'])),[['ball'],['marker']]);
  // '공 또는 콩주머니'는 둘 중 하나만 있으면 된다.
  assert.deepEqual(gearOptions('부드러운 공 또는 콩주머니'),['ball','beanbag']);
  assert.ok(playableWith(fake(['부드러운 공 또는 콩주머니']),new Set(['beanbag'])));
  // '공간'은 공이 아니고, '선택:'과 '없으면 빈손으로'는 꼭 챙길 것이 아니다.
  assert.deepEqual(gearNeeds(fake(['개인 공간','선택: 어린이 라켓','손수건 1장 · 1인당(없으면 빈손으로)'])),[]);
  assert.ok(!playableWith(fake(['콩주머니 3개']),new Set(['ball'])));
  assert.ok(playableWith(fake(['콩주머니 3개']),new Set(['beanbag'])));
  // 아무것도 체크하지 않으면 준비물 없이 하는 활동만, 모두 체크하면 모든 활동.
  const all=new Set(GEAR_KINDS.map(k=>k.id));
  assert.ok(AVAILABLE_GAMES.every(g=>playableWith(g,all)),'모든 준비물을 가지면 모든 활동을 할 수 있다');
  const none=AVAILABLE_GAMES.filter(g=>playableWith(g,new Set()));
  assert.ok(none.length>0&&none.length<AVAILABLE_GAMES.length);
  assert.ok(playableWith(game('sig-signal-captain'),new Set()),'준비물 없는 대표 게임');
  assert.deepEqual(parseGear('ball,x,marker'),['marker','ball']);assert.deepEqual(parseGear(['card',3]),['card']);assert.deepEqual(parseGear(null),[]);
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/!gearOnly \|\| playableWith\(g,owned\)/);
  assert.match(hub,/writeStorage\(GEAR_KEY,/);
  assert.match(hub,/updateFilter\('gear',gearOnly\?'':'mine'\)/);
});

test('해 봤어요: 반 기록 + 직접 표시, 끄면 기록이 있어도 숨기고 같은 상태면 표시를 지운다', () => {
  assert.deepEqual([...doneSet(['a','b'],{})].sort(),['a','b']);
  assert.deepEqual([...doneSet(['a'],{b:true,a:false})],['b']);
  assert.deepEqual(toggledMarks({},'a',true,true),{a:false});
  assert.deepEqual(toggledMarks({a:false},'a',true,false),{});
  assert.deepEqual(toggledMarks({},'b',false,false),{b:true});
  assert.deepEqual(toggledMarks({b:true},'b',false,true),{});
  assert.deepEqual(parseDoneMarks({a:true,'bad key!':true,b:'yes',c:false}),{a:true,c:false});
  assert.deepEqual(parseDoneMarks('x'),{});
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/data-done>✅ 해 봤어요/);
  // r163: '안 해 본 것 먼저'는 조건의 정렬 고르기(추천·짧은·긴·안 해 본) 하나가 됐다. 고르면 접혀 있어도 고른 조건 칩으로 보인다.
  assert.match(hub,/\['fresh','안 해 본 것 먼저'\]/);
  assert.match(hub,/const freshFirst=order==='fresh'/);
  assert.match(hub,/key:'order',label:`정렬: /);
  assert.match(hub,/sort\(\(a,b\)=>Number\(isDone\(a\.type\)\)-Number\(isDone\(b\.type\)\)\)/);
  assert.match(read('src/application/doneActivities.ts'),/classKey\(DONE_KEY\)/);
  assert.match(read('src/presentation/PrivacyPage.tsx'),/"해 봤어요" 표시/);
});

test('조건에서 하나 뽑기: 지금 목록 안에서만 뽑고, 다른 활동 뽑기가 있다', async () => {
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/const drawOne=\(\)=>\{const others=games\.filter\(g=>g\.type!==picked\)/);
  assert.match(hub,/data-draw-again/);
  assert.match(hub,/aria-labelledby="activity-picked-title"/);
  // round 178: 넓은 화면과 휴대폰에 따로 있던 단추를 상황 단추 줄의 맨 끝 하나로 합쳤다(휴대폰에서는 여덟째 칸이라 두 줄이 꽉 찬다).
  const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
  const row=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub')).filter(n=>n.tag==='button'&&n.parents.some(p=>p.classes.includes('quick-picks')));
  assert.equal(row.length,8);assert.ok('data-draw-one' in row[7].attrs);assert.equal(row[7].text,'🎲 하나 뽑기');
  assert.ok(!nodesOf(await renderPage(createElement(ActivityLibrary),'/hub?q='+encodeURIComponent('없는말없는말'))).some(n=>'data-draw-one' in n.attrs),'뽑을 활동이 없으면 단추도 없다');
});

test('수업 화면: 번호 붙인 규칙·1~15분 시간·청홍 점수를 한 화면에, 주소는 /hub/screen/:활동', () => {
  assert.deepEqual([...SCREEN_MINUTES],[1,3,5,10,15]);
  assert.deepEqual(parseScreenScores({type:'a',scores:[2,5]},'a'),[2,5]);
  assert.deepEqual(parseScreenScores({type:'b',scores:[2,5]},'a'),[0,0]);
  assert.deepEqual(parseScreenScores({type:'a',scores:[-1,5]},'a'),[0,0]);
  assert.deepEqual(parseScreenScores({type:'a',scores:[1.5,5]},'a'),[0,0]);
  assert.match(read('src/App.tsx'),/<Route path="\/hub\/screen\/:gameType" element=\{<ClassScreenPage \/>\} \/>/);
  assert.equal(routeTitle('/hub/screen/sig-signal-captain').split(' · ')[0],'수업 화면');
  const page=read('src/presentation/ClassScreenPage.tsx');
  assert.match(page,/safeReturnPath\(params\.get\('returnTo'\)\)\?\?'\/hub'/);
  assert.match(page,/role="timer"/);
  assert.match(page,/두 팀 점수를 모두 0으로 할까요\?/);
  assert.doesNotMatch(page,/#[0-9a-f]{3,6}\b/i,'화면 파일에 색 값을 직접 쓰지 않는다');
  const css=read('src/presentation/ClassScreenPage.css');
  for (const m of css.matchAll(/font-size:(\d+)px/g)) assert.ok(Number(m[1])>=14,`글씨 ${m[1]}px`);
  assert.match(read('src/presentation/ActivityLibrary.tsx'),/data-screen-link>📺 수업 화면으로 띄우기/);
});
