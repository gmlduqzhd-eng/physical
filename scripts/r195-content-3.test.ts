import {test} from 'node:test';
import assert from 'node:assert/strict';
import React,{createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SAFETY_LESSONS,SAFETY_LESSON_IDS,safetyScenarios} from '../src/domain/safetyLessons';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {FEATURED_EVALUATION,activityEvaluation} from '../src/domain/featuredEvaluation';
import {NO_STANDARD_ACTIVITIES,OTHER_GRADE_STANDARD,REVIEWED_STANDARDS,reviewedCodes} from '../src/domain/reviewedStandards';
import {PENDING_CURRICULUM_CODE} from '../src/domain/curriculumCode';
import {ALL_STANDARDS} from '../src/data/curriculumStandards';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {generateLessonPlan} from '../src/domain/lessonPlan';
import {teacherGuide} from '../src/domain/teacherGuide';
import {printSet} from '../src/domain/printSets';
import {TeacherGuidePanel} from '../src/presentation/components/TeacherGuidePanel';

Object.assign(globalThis,{React});
const NEW_SAFETY=['safety-playground','safety-bike','safety-winter','safety-head-bump'] as const;
const plan=(id:string,grade:'1~2학년 · 즐거운 생활 연계'|'3~4학년군'|'5~6학년군')=>generateLessonPlan(grade,40,'자동','','자동 추천',24,'체육관','교사용 1대',[],LESSON_GAME_CATALOG.find(l=>l.id===id)!,'manual' as never);

test('새 안전 수업 네 가지: 상황 셋과 다른 상황 셋, 공식 자료, 그림 카드가 있고 위험한 흉내를 시키지 않는다',()=>{
 for(const id of NEW_SAFETY){
  const spec=SAFETY_LESSONS[id],game=AVAILABLE_GAMES.find(g=>g.type===id);assert.ok(game,id);assert.equal(game.name,spec.name);
  assert.equal(spec.scenarios.length,3);assert.equal(safetyScenarios(id,'alternate').length,3);assert.ok(spec.sources.length>=2);
  for(const s of spec.sources)assert.match(new URL(s.url).hostname,/(?:\.go\.kr|^www\.korea\.kr|^www\.cdc\.gov)$/,`${id}: 공공 기관 자료`);
  assert.match(spec.boundary,/않아요/);assert.ok(printSet(id)!.cards.filter(c=>!c.text).length>=4,id);
  for(const s of spec.scenarios)assert.doesNotMatch(s.rehearsal,/부딪히는 흉내|뛰어내려|미끄러져|매달려/,`${id}: ${s.rehearsal}`);
 }
 const head=JSON.stringify(SAFETY_LESSONS['safety-head-bump']);
 assert.match(head,/그날은 다시 하지 않고/);assert.match(head,/보호자에게도 꼭 알려요/);assert.match(head,/119/);assert.match(head,/며칠 뒤/);
 assert.match(JSON.stringify(SAFETY_LESSONS['safety-bike']),/전동 킥보드는 어린이가 운전할 수 없어요/);
});

test('추천 활동 48개 모두에 그 활동만의 평가 문장이 있다',()=>{
 const ids=FEATURED_GAMES.map(g=>g.type);
 assert.deepEqual(Object.keys(FEATURED_EVALUATION).sort(),[...ids].sort());
 const all:string[]=[];
 for(const [id,x] of Object.entries(FEATURED_EVALUATION)){
  assert.match(x.look,/는가$/,id);
  for(const text of [x.good,x.ok,x.help]){assert.match(text,/다\.$/,`${id}: ${text}`);assert.ok(text.length>=15&&text.length<=70,`${id}: ${text.length}자`);}
  for(const q of x.self)assert.match(q,/요\?$/,`${id}: ${q}`);
  // 이기고 진 것, 친구와 견준 순위로 나누지 않고, 도움 필요는 무엇을 도울지 적는다.
  assert.doesNotMatch([x.good,x.ok,x.help].join(' '),/이긴|승리|1등|빨리 끝|못한다\.$|부족/,id);
  assert.match(x.help,/(?:면|에서) /,`${id}: 도움 방법이 적혀 있다`);
  all.push(x.look,x.good,x.ok,x.help,...x.self);
 }
 assert.equal(new Set(all).size,all.length,'같은 문장을 두 번 쓰지 않는다');
});

test('평가 문장은 선생님 안내와 지도안에 나온다',()=>{
 const game=AVAILABLE_GAMES.find(g=>g.type==='target')!,own=activityEvaluation('target')!;
 const html=renderToStaticMarkup(createElement(TeacherGuidePanel,{game}));
 for(const text of [own.look,own.good,own.ok,own.help,...own.self])assert.ok(html.includes(text),text);
 assert.match(html,/<details class="teacher-guide-suggested teacher-guide-evaluation"><summary>/,'접어 둔다');
 for(const grade of ['1~2학년 · 즐거운 생활 연계','3~4학년군','5~6학년군'] as const){
  const made=plan('target',grade);
  assert.deepEqual(made.evaluation.levels?.map(l=>l[0]),['잘함','보통','도움 필요']);
  assert.equal(made.evaluation.checklist[0],'결과를 보고 거리와 힘을 조절하는지 살펴본다.');
  assert.deepEqual(made.selfEval.items.slice(0,2),own.self);
 }
 const plain=LESSON_GAME_CATALOG.find(l=>!activityEvaluation(l.id))!;
 assert.equal(plan(plain.id,'3~4학년군').evaluation.levels,undefined,'추천 활동이 아니면 예전 문장 그대로');
});

test('추천 활동 가운데 번호를 견주어 보지 않은 것이 없고, 정한 번호는 고시 49개 안에 있다',()=>{
 const codes=new Map(ALL_STANDARDS.map(s=>[s.code,s]));
 for(const game of FEATURED_GAMES){
  if(game.grades.every(g=>g==='1~2학년'))continue; // 1~2학년은 체육 교과가 없어 번호가 없다.
  assert.ok(reviewedCodes(game.type,game.achievement.code),`${game.type}: 아직 견주어 보지 않았다`);
  assert.ok(teacherGuide(game).standards.every(s=>s.source!=='suggested'),game.type);
 }
 for(const [id,list] of Object.entries(REVIEWED_STANDARDS)){
  const game=GAMES.find(g=>g.type===id);assert.ok(game,id);
  assert.equal(game.achievement.code,PENDING_CURRICULUM_CODE,`${id}: 활동 자료에 번호가 있으면 여기에 두지 않는다`);
  assert.ok(!NO_STANDARD_ACTIVITIES.has(id)&&!(id in OTHER_GRADE_STANDARD),`${id}: 한 곳에만 적는다`);
  const grades=list.map(code=>{const s=codes.get(code);assert.ok(s,`${id}: ${code}`);assert.ok(game.grades.includes(s.gradeGroup),`${id}: ${code}`);return s.gradeGroup;});
  assert.equal(new Set(grades).size,grades.length,`${id}: 학년군마다 하나`);
 }
});

test('지도안의 영역은 정한 번호의 영역과 같고, 맞는 번호가 없는 학년군은 비워 둔다',()=>{
 for(const [id,list] of Object.entries(REVIEWED_STANDARDS))for(const grade of ['3~4학년군','5~6학년군'] as const){
  const want=ALL_STANDARDS.filter(s=>s.gradeGroup===grade&&list.includes(s.code)),made=plan(id,grade).curriculum;
  assert.deepEqual(made.standards.map(s=>s.code),want.map(s=>s.code),`${id} ${grade}`);
  if(want.length)assert.equal(made.domain,want[0].domain,`${id} ${grade}`);
 }
 for(const id of SAFETY_LESSON_IDS)assert.deepEqual(reviewedCodes(id,PENDING_CURRICULUM_CODE),['[6체01-04]'],id);
});
