import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {matchSports,matchesActivitySearch} from '../src/domain/activitySearch';
import {FEATURE_SHORTCUTS,matchShortcuts} from '../src/domain/featureShortcuts';
import {activityGroup} from '../src/domain/activityGroups';
import {activityVariations} from '../src/domain/activityVariations';
import {LESSON_STAGES,fitsStage,lessonStages,splitStageQuery} from '../src/domain/lessonStage';
import {fitsSituation} from '../src/domain/quickPicks';
import {inTheme} from '../src/domain/weeklyThemes';
import {activityFit} from '../src/domain/activityFit';
import {HOME_THEMES} from '../src/domain/homeIndex.generated';
import {EXPEDITION_BY_ID,EXPEDITION_GAMES} from '../src/domain/expeditionGames';
import {EXPEDITION_CAUTION} from '../src/domain/expeditionClarity';
import {SPORT_BY_ID,SPORT_EVENTS,filterSports} from '../src/domain/sportsClassroom';

const game=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id)!;
const read=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const found=(q:string)=>AVAILABLE_GAMES.filter(g=>matchesActivitySearch(g,q));

test('종목 28개 이름을 치면 활동 결과 수와 상관없이 그 종목 교실이 나온다',()=>{
 assert.equal(SPORT_EVENTS.length,28);
 for(const e of SPORT_EVENTS){
  assert.ok(matchSports(e.name).some(s=>s.id===e.id),e.name);
  assert.ok(matchSports(` ${e.name} 수업`).some(s=>s.id===e.id),`${e.name} 수업`);
  assert.ok(matchSports([...e.name].join(' ')).some(s=>s.id===e.id),`${e.name} 띄어 쓰기`);
 }
 assert.deepEqual(matchSports('태권도').map(s=>s.id),['taekwondo']);
 for(const [word,id] of [['테니스','softtennis'],['티볼','baseball'],['씨름','judo'],['계주','relay'],['스케이팅','roller'],['줄다리기','rowing'],['이스포츠','esports']])assert.ok(matchSports(word).some(s=>s.id===id),word);
 for(const word of ['','공','스포츠','교실','풍선','준비운동','놀이'])assert.deepEqual(matchSports(word),[],word);
 const hub=read('src/presentation/ActivityLibrary.tsx');
 assert.match(hub,/to=\{`\/sports\/\$\{s\.id\}`\} data-sport-hit=/);
 assert.ok(hub.indexOf('data-sport-hit')<hub.indexOf('data-shortcut={'),'종목 교실이 다른 바로가기보다 먼저');
 assert.ok(hub.indexOf('data-search-shortcuts')<hub.indexOf('className="activity-filter-row"'),'검색칸 바로 아래');
});

test("'준비운동'·'본활동'·'정리운동'은 수업 단계 조건과 같은 활동을 찾는다",()=>{
 for(const s of LESSON_STAGES){
  const ids=found(s.label).map(g=>g.type);
  assert.ok(ids.length>0,s.label);
  assert.deepEqual(ids,AVAILABLE_GAMES.filter(g=>fitsStage(g,s.id)).map(g=>g.type),s.label);
 }
 assert.deepEqual(splitStageQuery('준비 운동 교실'),{stage:'warmup',rest:'교실'});
 assert.deepEqual(splitStageQuery('몸풀기'),{stage:'warmup',rest:''});
 assert.deepEqual(splitStageQuery('기본 활동'),{stage:null,rest:'기본 활동'});
 assert.ok(found('정리운동 교실').every(g=>fitsStage(g,'cooldown')&&activityFit(g).spaces.includes('교실')));
 // 활동 이름을 그대로 치면 수업 단계로 새지 않는다.
 for(const g of AVAILABLE_GAMES){assert.equal(splitStageQuery(g.name).stage,null,g.name);assert.ok(matchesActivitySearch(g,g.name),g.name);}
 assert.match(read('src/presentation/ActivityLibrary.tsx'),/data-stage-hit=/);
});

test('한 글자 바로가기 낱말은 검색어와 똑같을 때만 맞고, 낱말 가운데 글자에는 걸리지 않는다',()=>{
 const ids=(q:string)=>matchShortcuts(q,20).map(s=>s.id);
 for(const q of ['준비운동','준비물','나비','비밀지도','비석치기','수비','준비','체육'])assert.ok(!ids(q).includes('rain'),q);
 assert.deepEqual(ids('비'),['rain']);assert.ok(ids('비 오는 날').includes('rain'));assert.ok(ids('우천').includes('rain'));assert.ok(ids('교실체육').includes('rain'));assert.ok(ids('교실 체육').includes('rain'));
 for(const [q,id] of [['줄서기','tool-rope-relay'],['밧줄','tool-rope-relay'],['태권도장','low-stamps'],['강강술래','tool-role-swap'],['놀이','pool-prep']])assert.ok(!ids(q).includes(id),q);
 for(const [q,id] of [['줄','tool-rope-relay'],['줄넘기','tool-rope-relay'],['도장','low-stamps'],['칭찬도장','low-stamps'],['생존수영','pool-prep'],['초시계','tool-timer'],['시계','tool-timer'],['나누기','tool-groups']])assert.ok(ids(q).includes(id),q);
 for(const s of FEATURE_SHORTCUTS)for(const k of s.keywords)assert.ok(ids(k).includes(s.id),`${s.id} ${k}`);
});

test("공·도구 묶음에는 준비물에 공이나 다루는 도구가 있는 활동만 있다('성공'의 '공'은 공이 아니다)",()=>{
 const TOOL=/공|풍선|콩주머니|스카프|손수건|셔틀|라켓/;
 for(const g of AVAILABLE_GAMES)if(activityGroup(g).id==='ball'){
  assert.match((g.equipment??[]).join(' / '),TOOL,`${g.type} ${g.name}`);
  assert.ok(HOME_THEMES.ball.includes(g.type),g.type);
 }
 for(const id of ['exp-phone-03','exp-phone-05','exp-phone-06','exp-phone-10','exp-phone-12','exp-phone-30','exp-tablet-01','exp-tablet-02','exp-tablet-06','exp-tablet-07'])assert.notEqual(activityGroup(game(id)).id,'ball',id);
 for(const id of ['exp-phone-31','exp-phone-32','exp-phone-35','exp-phone-38','exp-tablet-31','exp-tablet-37'])assert.equal(activityGroup(game(id)).id,'ball',id);
 assert.doesNotMatch(activityVariations(game('exp-tablet-02'),false)[0].text,/공|풍선/);
});

test('얼음 연극·감정 온도계는 리듬·표현, 편한 숨 쉼터는 정리·이완이다',()=>{
 for(const id of ['musical_freeze','emotion-thermometer']){assert.equal(activityGroup(game(id)).id,'rhythm',id);assert.ok(!lessonStages(game(id)).includes('cooldown'),id);}
 assert.equal(activityGroup(game('breath-pacer-478')).id,'calm');assert.deepEqual(lessonStages(game('breath-pacer-478')),['cooldown']);
 assert.equal(inTheme(game('musical_freeze'),'balance'),false);assert.ok(!HOME_THEMES.balance.includes('musical_freeze'));
});

test('비 오는 날 목록에는 정리운동·버티기·유연성·습관 익히기 활동이 없다',()=>{
 const rain=AVAILABLE_GAMES.filter(g=>fitsSituation(g,'rain'));
 assert.ok(rain.length>=20);
 for(const g of rain){assert.ok(!fitsStage(g,'cooldown'),g.type);assert.ok(!['calm','balance','safety'].includes(activityGroup(g).id),g.type);assert.doesNotMatch(`${g.name} ${g.subCategory}`,/버티기|유연성|스트레칭/,g.type);}
 for(const id of ['breath-pacer-478','stretch','plank','phone-play-027','one_leg'])assert.ok(!rain.some(g=>g.type===id),id);
});

test('활동 이름은 겹치지 않고, 바꾼 이름의 옛 이름으로도 찾는다',()=>{
 const names=AVAILABLE_GAMES.map(g=>g.name);
 assert.deepEqual(names.filter((n,i)=>names.indexOf(n)!==i),[]);
 assert.equal(game('exp-tablet-14').name,'모둠 낱말 만들기');assert.equal(game('low-learn-letter').name,'몸으로 글자 만들기');
 for(const q of ['모둠 낱말 만들기','몸으로 글자 만들기','신체 문자 송신소'])assert.ok(matchesActivitySearch(GAMES.find(g=>g.type==='exp-tablet-14')!,q),q);
 assert.ok(!activityFit(game('low-ball-balloon')).spaces.includes('운동장'),'풍선은 바람에 날아가요');
});

test('공 안전 문구는 준비물에 공이 있는 원정 활동에만 있고, 나머지에는 알맞은 주의 한 줄이 있다',()=>{
 for(const g of EXPEDITION_GAMES){
  const ball=g.equipment.some(e=>/공/.test(e));
  if(/공은 얼굴을/.test(g.safety))assert.ok(ball,`${g.id} ${g.name}`);
  if(AVAILABLE_GAMES.some(a=>a.type===g.id)&&!ball)assert.ok(EXPEDITION_CAUTION[g.id]&&g.safety.includes(EXPEDITION_CAUTION[g.id]),`${g.id} ${g.name}: 주의 한 줄`);
  assert.match(g.safety,/통증이 있으면 멈춰요/,g.id);
 }
 for(const [id,line] of Object.entries(EXPEDITION_CAUTION)){assert.ok(EXPEDITION_BY_ID.has(id),id);assert.match(line,/요\.$/,id);assert.ok(line.length<=45,id);}
 assert.match(EXPEDITION_BY_ID.get('exp-phone-03')!.safety,/가는 쪽을 먼저 봐요/);
 assert.match(EXPEDITION_BY_ID.get('exp-phone-32')!.safety,/공은 얼굴을 향해/);
});

test('종목 교실: 장소·준비물·역할·쉽게/어렵게가 규칙과 안전 약속에 어긋나지 않는다',()=>{
 const s=(id:string)=>SPORT_BY_ID.get(id)!;
 for(const e of SPORT_EVENTS){
  const safety=e.safety.join(' '),gear=e.gear.filter(g=>!/강당에서 쉽게/.test(g)).join(' ');
  if(/강당 바닥에서만/.test(safety))assert.deepEqual(e.place,['강당'],e.id);
  // 바퀴 보드는 매끄러운 바닥, 풍선은 바람 없는 곳에서만 쓴다.
  if(/스쿠터보드|풍선/.test(gear))assert.ok(!e.place.includes('운동장'),e.id);
  if(/매트 위에서만/.test(safety))assert.ok(/매트/.test(gear)&&!e.place.includes('운동장'),e.id);
  assert.ok(!e.hard.includes(e.easyTip),e.id);
  // '쉽게'에 적은 시간은 고를 수 있는 시간이어야 한다.
  const sec=/(\d+)초/.exec(e.easyTip)?.[1];if(sec&&/시간|판/.test(e.easyTip)&&!/얼음/.test(e.easyTip))assert.ok(e.timers.includes(Number(sec)),`${e.id} ${sec}초`);
 }
 assert.ok(!filterSports('classroom').some(e=>e.id==='roller'));
 assert.doesNotMatch(s('softtennis').sub+s('softtennis').gear.filter(g=>!/강당에서 쉽게/.test(g)).join(' '),/풍선/);assert.match(s('softtennis').easyTip,/풍선/);
 // 쉬운 방법에서만 쓰는 풍선도 준비물 목록에 있어야 준비할 수 있다. 탁구는 굴릴 때 네트를 치운다.
 assert.ok(s('softtennis').gear.includes('풍선 (강당에서 쉽게 할 때)'));assert.match(s('tabletennis').easyTip,/네트를 치우고/);
 assert.match(s('esports').easyTip,/말로도/);
 const role=(id:string,name:string)=>s(id).roles.find(([r])=>r.startsWith(name))?.[1];
 assert.equal(role('esports','캐릭터'),1);assert.equal(role('esports','조종사'),0);
 assert.ok(!s('baseball').roles.some(([r])=>r.startsWith('수비수')),'수비는 한 명이 아니라 팀 전체가 해요');
 assert.match(s('pentathlon').gear.join(' '),/콩주머니/);
});
