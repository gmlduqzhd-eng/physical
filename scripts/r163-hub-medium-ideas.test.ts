// r163: today-pe 보통 아이디어 — 바꿔 하기 칸, 선생님 메모, 이번 주 테마, 정렬, 수업 단계.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {LESSON_STAGES,fitsStage,lessonStages,parseLessonStage} from '../src/domain/lessonStage';
import {COOLDOWN_IDS,WARMUP_IDS} from '../src/domain/todayLesson';
import {activityVariations} from '../src/domain/activityVariations';
import {WEEKLY_THEMES,inTheme,weeklyTheme} from '../src/domain/weeklyThemes';
import {HOME_THEMES} from '../src/domain/homeIndex.generated';
import {homeWeeklyTheme} from '../src/domain/homeCatalog';
import {FEATURED_GAMES,featuredFirst,hubPool,includesArchive,libraryLead} from '../src/domain/featuredGames';
import {NOTE_MAX,NOTES_KEY,parseNotes,withNote} from '../src/application/activityNotes';
import {createElement} from 'react';
import {nodesOf,renderPage} from './home-for-test';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('수업 단계: 모든 활동이 한 단계 이상이고, 정리 활동은 정리운동만, 오늘 수업의 준비·정리 목록과 맞는다', () => {
  assert.deepEqual(LESSON_STAGES.map(s=>s.label),['준비운동','본활동','정리운동']);
  for(const g of AVAILABLE_GAMES)assert.ok(lessonStages(g).length>0,g.type);
  for(const id of COOLDOWN_IDS){const g=GAMES.find(x=>x.type===id);if(g)assert.deepEqual(lessonStages(g),['cooldown'],id);}
  for(const id of WARMUP_IDS){const g=GAMES.find(x=>x.type===id);if(g)assert.ok(fitsStage(g,'warmup'),id);}
  const count=(s:'warmup'|'main'|'cooldown')=>AVAILABLE_GAMES.filter(g=>fitsStage(g,s)).length;
  assert.ok(count('warmup')>=20&&count('cooldown')>=8&&count('main')>=100,`${count('warmup')}/${count('main')}/${count('cooldown')}`);
  // 표현(발표·장면 만들기) 활동은 준비운동 후보로 자동 분류하지 않는다.
  for(const g of AVAILABLE_GAMES)if(g.domain==='표현'&&!(WARMUP_IDS as readonly string[]).includes(g.type))assert.ok(!fitsStage(g,'warmup'),g.type);
  assert.equal(parseLessonStage('warmup'),'warmup');assert.equal(parseLessonStage('x'),null);assert.equal(parseLessonStage(null),null);
});

test('바꿔 하기: 활동마다 인원·공간 도움말이 있고, 따로 적은 쉽게·어렵게가 있으면 겹치지 않는다', () => {
  for(const g of AVAILABLE_GAMES){
    const all=activityVariations(g,false).map(v=>v.label),own=activityVariations(g,true).map(v=>v.label);
    assert.deepEqual(all,['더 쉽게','더 어렵게','인원이 적을 때','좁은 곳에서'],g.type);
    assert.deepEqual(own,['인원이 적을 때','좁은 곳에서'],g.type);
    for(const v of activityVariations(g,false))assert.ok(v.text.length>=10&&v.text.length<=120,`${g.type} ${v.label}`);
  }
  const lib=read('src/presentation/ActivityLibrary.tsx');
  // 기존 '쉽게 · 어렵게 · 앉아서' 칸은 그대로 두고 아래에 따로 붙인다.
  assert.match(lib,/<h4>쉽게 · 어렵게 · 앉아서<\/h4>[\s\S]*<h4>학년·상황에 맞게 바꿔 하기<\/h4>/);
  assert.match(lib,/activityVariations\(g,d\.adapt\.some\(a=>a\.label==='쉽게'\)\)/);
});

test('이번 주 테마: 월요일마다 바뀌고, 테마마다 고를 활동이 넉넉하다', async () => {
  assert.equal(new Set(WEEKLY_THEMES.map(t=>t.id)).size,WEEKLY_THEMES.length);
  const mon=new Date(2026,11,21),sun=new Date(2026,11,27),nextMon=new Date(2026,11,28);
  assert.equal(weeklyTheme(mon).id,weeklyTheme(sun).id);
  assert.notEqual(weeklyTheme(mon).id,weeklyTheme(nextMon).id);
  const seen=new Set<string>();for(let w=0;w<WEEKLY_THEMES.length;w++)seen.add(weeklyTheme(new Date(2026,11,21+7*w)).id);
  assert.equal(seen.size,WEEKLY_THEMES.length,'여섯 주 동안 테마가 한 번씩 돈다');
  for(const t of WEEKLY_THEMES){
    const pool=featuredFirst(AVAILABLE_GAMES.filter(g=>inTheme(g,t.id))).map(g=>g.type);
    assert.deepEqual([...HOME_THEMES[t.id]],pool,`${t.id}: 생성 목록이 inTheme과 같다(npm run gen:game-index)`);
    assert.ok(pool.length>=9,`${t.id}: ${pool.length}개`);
  }
  // round 176: 날마다 3개씩 보여 주던 처음 화면의 줄은 없어졌다. 카드에 적는 활동 수는 그 주 테마에 드는, 지금 쓸 수 있는 활동 수와 같다.
  for(let w=0;w<WEEKLY_THEMES.length;w++){const day=new Date(2026,11,21+7*w),home=homeWeeklyTheme(day);assert.equal(home.theme.id,weeklyTheme(day).id);assert.equal(home.total,HOME_THEMES[home.theme.id].length);assert.ok(home.total>=9,home.theme.id);}
  // round 176: 처음 화면의 테마 줄은 활동 찾기 아래 '더 찾기'의 카드로 옮겼다. 이번 주 테마의 이름과 활동 수를 말하고, 그 테마로 거른 목록을 연다.
  const {HubMoreSections}=await import('../src/presentation/components/HubMoreSections');
  const card=nodesOf(await renderPage(createElement(HubMoreSections),'/hub')).find(n=>n.attrs['data-hub-more-link']==='theme'),now=homeWeeklyTheme(new Date());
  assert.ok(card);assert.equal(card.attrs.href,`/hub?theme=${now.theme.id}&view=all`);
  assert.ok(card.text.includes(`이번 주 테마 · ${now.theme.label}`)&&card.text.includes(`활동 ${now.total}개`),card.text);
  // 카드는 화면을 열 때의 날짜로 정한다(날짜를 박아 두지 않는다).
  assert.match(read('src/presentation/components/HubMoreSections.tsx'),/useState\(\(\) => homeWeeklyTheme\(new Date\(\)\)\)/);
  // 첫 화면 가벼움: 홈은 gamesData를 직접 받지 않는다(테마 목록은 생성 파일에서).
  assert.doesNotMatch(read('src/domain/homeCatalog.ts'),/from '\.\/gamesData'/);
});

test('정렬·수업 단계·테마 조건: 활동 찾기 주소로 남고, 지우기·조건 개수에 들어간다', () => {
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/\['short','짧은 것 먼저'\],\['long','긴 것 먼저'\]/);
  assert.match(hub,/order==='short' \? \[\.\.\.ordered\]\.sort\(\(a,b\)=>minutesOf\(a\)-minutesOf\(b\)\)/);
  assert.match(hub,/order==='long' \? \[\.\.\.ordered\]\.sort\(\(a,b\)=>minutesOf\(b\)-minutesOf\(a\)\)/);
  assert.match(hub,/data-stage-filter/);assert.match(hub,/data-sort/);
  assert.match(hub,/\(!stage \|\| fitsStage\(g,stage\)\) && \(!themeInfo \|\| inTheme\(g,themeInfo\.id\)\)/);
  assert.match(hub,/'situation','gear','stage','theme',/);
  assert.match(hub,/moreCount=\[phoneOnly,gearOnly,!!order,!!stage,/);
  assert.match(hub,/key:'stage',label:`수업 단계: /);
});

test('선생님 메모: 이 기기에만, 길이·키 제한, 비우면 지움, 혼자 하기·학생 기기에는 없음', () => {
  assert.ok(NOTES_KEY.startsWith('physical_'),'기기 정보 지우기에 함께 지워진다');
  const n=withNote({},'tag-game','콘 간격 넓게','',5);
  assert.deepEqual(n,{'tag-game':{caution:'콘 간격 넓게',tip:'',at:5}});
  assert.deepEqual(withNote(n,'tag-game','  ',''),{});
  assert.equal(withNote({},'x','가'.repeat(NOTE_MAX+50),'').x.caution.length,NOTE_MAX);
  assert.equal(withNote({},'x','a\u0007b\n다음','').x.caution,'ab\n다음');
  assert.deepEqual(parseNotes({'bad key!':{caution:'a'},ok:{caution:'a',tip:3},empty:{caution:'',tip:''},arr:[1]}),{ok:{caution:'a',tip:'',at:0}});
  assert.deepEqual(parseNotes('x'),{});
  const lib=read('src/presentation/ActivityLibrary.tsx');
  assert.match(lib,/\{!solo&&<ActivityNoteEditor id=\{g\.type\} name=\{g\.name\}\/>\}/);
  const play=read('src/presentation/GamePlayPage.tsx');
  assert.match(play,/\{!hasBattle&&!soloMode&&gameType&&<ActivityNoteToolbar id=\{gameType\}\/>\}/);
  const screen=read('src/presentation/ClassScreenPage.tsx');
  assert.match(screen,/<ActivityNoteView id=\{game\.type\}/);
  assert.match(screen,/window\.print\(\)/);
  assert.match(read('src/presentation/ClassScreenPage.css'),/@media print\{[\s\S]*class-screen-side[\s\S]*display:none/);
  const note=read('src/presentation/components/ActivityNote.tsx');
  assert.match(note,/학생 이름은 적지 마세요/);
  assert.match(read('src/presentation/PrivacyPage.tsx'),/선생님이 활동마다 적은 메모/);
});

test('수업 단계를 고르면 보관함까지 함께 찾는다(추천 목록만으로는 정리운동이 2개뿐)', () => {
  const base={viewAll:false,query:'',phoneOnly:false};
  assert.equal(includesArchive({...base,stage:null}),false,'단계를 고르지 않으면 추천 활동만');
  for(const {id} of LESSON_STAGES){
    const found=hubPool({...base,stage:id}).filter(g=>fitsStage(g,id));
    assert.equal(found.length,AVAILABLE_GAMES.filter(g=>fitsStage(g,id)).length,id);
    assert.ok(found.length>FEATURED_GAMES.filter(g=>fitsStage(g,id)).length,id);
  }
  // 머리말도 지금 보이는 범위를 말하고, 눌러도 목록이 바뀌지 않는 '보관함까지 모두 보기'는 숨긴다.
  assert.match(libraryLead(false,false,0,{stage:'cooldown'}),/보관함까지 모두/);
  const hub=read('src/presentation/ActivityLibrary.tsx');
  assert.match(hub,/hubPool\(\{viewAll,query,phoneOnly,stage,grade\}\)/);
  assert.match(hub,/!query && !phoneOnly && !stage && <button type="button" className="activity-view-toggle"/);
});
