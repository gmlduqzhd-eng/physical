// 성취기준 49개를 고시와 맞추고, 아이를 빼는 규칙과 남을 방해하는 상품을 없앤 것을 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import ts from 'typescript';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {ALL_STANDARDS,STANDARDS_3_4,STANDARDS_5_6,STANDARD_CHECK_NOTE,standardText} from '../src/data/curriculumStandards';
import {LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {generateLessonPlan,pickStandards} from '../src/domain/lessonPlan';
import {teacherGuide} from '../src/domain/teacherGuide';
import {PENDING_CURRICULUM_CODE} from '../src/domain/curriculumCode';
import {generateNeisGroupComments} from '../src/application/neisGenerator';
import {SPORT_EVENT_DATA} from '../src/domain/sportsClassroomData';
import * as glossary from '../src/domain/glossary';
import type {RoomGroup} from '../src/domain/types';

const read=(path:string)=>readFileSync(path,'utf8');
const files=(dir:string):string[]=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?files(path):/\.(tsx?|json|html)$/.test(name)?[path]:[];});
const SOURCES=files('src').map(path=>({path,text:read(path)}));

// 교육부 고시 제2022-33호 [별책 11] 체육과 교육과정, 초등학교 성취기준. 앱 자료에서 가져오지 않고 고시 PDF에서 따로 옮겨 적었다.
const OFFICIAL_3_4:Record<string,string>={
 '[4체01-01]':'운동과 체력의 의미를 이해하고 관계를 파악한다.',
 '[4체01-02]':'기본 체력운동의 방법과 절차를 익히며 자신의 수준에 맞는 운동을 시도한다.',
 '[4체01-03]':'운동과 건강의 의미를 이해하고 관계를 파악한다.',
 '[4체01-04]':'건강을 위한 바른 생활 습관을 이해하고 생활 속에서 규칙적으로 실천한다.',
 '[4체01-05]':'자신의 신체적 특징을 긍정적으로 인식하고 운동 계획을 세워 안전하게 활동한다.',
 '[4체01-06]':'운동과 건강한 생활 습관 형성에 관심을 갖고 적극적으로 실천한다.',
 '[4체02-01]':'스포츠의 의미와 유형을 파악한다.',
 '[4체02-02]':'기본 움직임 기술의 의미와 종류를 이해하고 스포츠와의 관계를 파악한다.',
 '[4체02-03]':'움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.',
 '[4체02-04]':'기본 움직임 기술을 연결한 복합적인 움직임 기술을 파악하고 시도한다.',
 '[4체02-05]':'기술형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.',
 '[4체02-06]':'전략형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.',
 '[4체02-07]':'생태형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.',
 '[4체02-08]':'움직임 기술 수행에 자신감을 갖고 적극적으로 시도한다.',
 '[4체02-09]':'게임 활동에 최선을 다하고 규칙을 지킨다.',
 '[4체02-10]':'다양한 스포츠 환경에 개방적인 태도를 갖고 적극적이고 안전하게 스포츠 활동에 참여한다.',
 '[4체03-01]':'표현 활동의 의미와 기본 움직임 기술과의 관계를 파악한다.',
 '[4체03-02]':'움직임 요소에 따른 기본 움직임 기술의 표현 방법을 파악하고 시도한다.',
 '[4체03-03]':'기본 움직임 기술을 활용하여 사물이나 자연을 모방하여 표현한다.',
 '[4체03-04]':'기본 움직임 기술을 활용하여 느낌이나 생각을 표현한다.',
 '[4체03-05]':'기본 움직임 기술을 리듬에 맞춰 표현한다.',
 '[4체03-06]':'기본 움직임 기술을 도구를 활용하여 표현한다.',
 '[4체03-07]':'움직임의 심미적 표현에 대한 호기심과 감수성을 나타낸다.',
};
const OFFICIAL_5_6:Record<string,string>={
 '[6체01-01]':'건강 체력과 운동 체력의 의미와 요소를 파악하고 다양한 운동 방법을 탐색한다.',
 '[6체01-02]':'건강 체력과 운동 체력을 측정하고 자신의 체력 수준에 맞는 운동을 시도한다.',
 '[6체01-03]':'성장 발달의 의미와 특성을 이해하고 운동과의 관계를 파악한다.',
 '[6체01-04]':'운동 및 생활 속 위험 상황, 성장 발달을 저해하는 생활 방식의 문제점을 파악하고 예방 및 대처 방법을 익혀 안전하게 활동한다.',
 '[6체01-05]':'체력 운동을 끈기 있게 규칙적으로 수행한다.',
 '[6체01-06]':'성장과 발달 과정에서 나타나는 신체적, 정서적, 사회적 특성과 차이를 공감하고 위험 상황에 침착하게 대처한다.',
 '[6체02-01]':'기술형 스포츠의 의미와 유형을 파악한다.',
 '[6체02-02]':'기술형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.',
 '[6체02-03]':'기술형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.',
 '[6체02-04]':'전략형 스포츠의 의미와 유형을 파악한다.',
 '[6체02-05]':'전략형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.',
 '[6체02-06]':'전략형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.',
 '[6체02-07]':'생태형 스포츠의 의미와 유형을 파악한다.',
 '[6체02-08]':'생태형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.',
 '[6체02-09]':'생태형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.',
 '[6체02-10]':'스포츠 활동에 참여하며 목표를 달성하기 위한 의지를 실천하고 상대의 기술을 인정한다.',
 '[6체02-11]':'스포츠 활동에 참여하며 팀원과 협력하고 구성원을 배려한다.',
 '[6체02-12]':'스포츠 활동에 참여하며 환경을 아끼고 감사하는 태도를 실천한다.',
 '[6체03-01]':'표현 활동의 의미와 유형을 파악한다.',
 '[6체03-02]':'스포츠 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.',
 '[6체03-03]':'스포츠 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.',
 '[6체03-04]':'전통 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.',
 '[6체03-05]':'전통 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.',
 '[6체03-06]':'현대 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.',
 '[6체03-07]':'현대 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.',
 '[6체03-08]':'다양한 표현 활동 유형을 수용하고, 움직임 표현의 아름다움을 추구한다.',
};
const OFFICIAL={...OFFICIAL_3_4,...OFFICIAL_5_6};
// 같은 고시 '가. 내용 체계' 표(7~9쪽) 초등학교 칸의 내용 요소.
const ELEMENTS:Record<string,Record<'knowledge'|'process'|'attitude',string[]>>={
 '3~4학년군 운동':{knowledge:['운동과 체력','기본 체력운동 방법','운동과 건강','건강한 생활 습관'],
  process:['운동과 체력의 관계 파악하기','기본 체력 운동 시도하기','운동과 건강의 관계 파악하기','건강한 생활 습관 시도하기','안전하게 활동하기'],
  attitude:['긍정적 신체 인식','운동 및 건강에 관한 관심','운동 및 건강 습관 실천 의지']},
 '5~6학년군 운동':{knowledge:['건강 체력과 운동 체력','체력 종류별 운동 방법','운동과 성장 발달','안전한 생활 습관'],
  process:['건강 체력과 운동 체력의 의미와 요소 파악하기','체력을 측정하고 다양한 운동 시도하기','운동과 성장 발달의 관계 파악하기','운동과 생활 속 안전사고 예방 방법 탐색하며 대처하기','안전하게 활동하기'],
  attitude:['체력 운동 참여의 근면성','체력 증진을 위한 끈기','성장 발달의 차이 공감','안전사고에서의 침착성']},
 '3~4학년군 스포츠':{knowledge:['스포츠와 움직임 기술','기본 움직임 기술의 종류와 수행 방법','스포츠에서의 기본 움직임 기술 수행 방법'],
  process:['스포츠의 의미와 유형 이해하기','기본 움직임 기술과 스포츠의 관계 파악하기','기본 움직임 기술의 종류 파악하고 시도하기','스포츠 유형별 움직임 기술 종류 파악하기','스포츠 유형별 움직임 기술 시도하기','안전하게 움직이기'],
  attitude:['움직임 수행의 자신감과 적극성','최선을 다하는 태도','게임 규칙 준수','스포츠 환경에 대한 개방성','스포츠 활동 참여의 적극성']},
 '5~6학년군 스포츠':{knowledge:['기술형·전략형·생태형 스포츠의 유형','기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법','기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략'],
  process:['기술형·전략형·생태형 스포츠의 유형 파악하기','기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법 활용하기','기술형·전략형·생태형 스포츠의 기본 전략 적용하기','안전하게 활동하기'],
  attitude:['목표 달성 의지','상대 기술 인정','팀원과의 협력','구성원 배려','스포츠 환경을 아끼는 태도','스포츠 환경에 감사하는 태도']},
 '3~4학년군 표현':{knowledge:['표현 활동과 움직임 기술','기본 움직임 기술의 표현 방법'],
  process:['표현 활동의 움직임 기술 파악하고 시도하기','다양한 방법으로 움직임 기술 표현하기'],
  attitude:['움직임 표현에 대한 호기심','움직임 표현에 대한 감수성']},
 '5~6학년군 표현':{knowledge:['표현 활동의 유형','표현 활동의 유형별 움직임 기술 응용 방법','표현 활동의 유형별 움직임 기술 구성'],
  process:['표현 활동의 유형 파악하기','표현 활동의 유형별 움직임 기술 응용 방법 활용하기','표현 활동의 유형별 움직임 기술 구성하고 발표하기'],
  attitude:['다양한 표현 활동 유형에 대한 수용적 태도','움직임 표현의 심미성 추구']},
};
// 앱이 예전에 '성취기준'이라고 적어 두었지만 고시에는 없는 문장.
const OLD_SENTENCES=[
 '운동과 체력의 의미 및 관계를 이해한다.',
 '기본 체력운동의 방법과 절차를 익혀 자신의 수준에 맞게 시도한다.',
 '성장과 발달에 영향을 미치는 요인을 알고 건강한 생활 습관을 탐색한다.',
 '건강한 생활 습관을 이해하고 규칙적으로 실천한다.',
 '자신의 신체적 특징을 긍정적으로 인식하고 안전하게 운동한다.',
 '운동과 건강한 생활 습관 형성에 관심을 갖고 실천한다.',
 '움직임의 요소(힘, 시간, 공간, 흐름)를 이해한다.',
 '이동, 비이동, 조작 움직임의 유형을 파악한다.',
 '움직임 요소에 따라 기본 움직임 기술을 수행한다.',
 '기본 움직임을 연결한 복합 움직임 기술을 수행한다.',
 '기술형 스포츠에 적합한 기본 움직임을 수행한다.',
 '전략형 스포츠에 적합한 기본 움직임을 수행한다.',
 '생태형 스포츠에 적합한 기본 움직임을 수행한다.',
 '자연환경과 지형지물을 활용하는 생태형 스포츠의 기본 기능과 안전을 익힌다.',
 '게임에 최선을 다하고 규칙을 지킨다.',
 '자연 환경 속에서 신체와 정서를 이완하고 바른 호흡 습관을 형성한다.',
 '움직임 언어의 의미와 종류를 이해한다.',
 '움직임 요소에 따른 표현 방법을 탐색하고 시도한다.',
 '사물이나 자연을 움직임으로 모방하여 표현한다.',
 '느낌과 생각을 움직임으로 표현하고 서로의 움직임을 감상한다.',
 '기본 움직임을 리듬에 맞춰 표현한다.',
 '도구를 활용하여 움직임을 표현한다.',
 '건강 체력과 운동 체력의 의미·요소를 알고 운동 방법을 탐색한다.',
 '체력을 측정하고 자신의 수준에 맞는 운동을 수행한다.',
 '영양, 휴식, 운동이 건강에 미치는 영향을 이해하고 실천한다.',
 '비만, 약물 등의 건강 문제를 이해하고 예방한다.',
 '기술형 스포츠의 의미와 유형을 이해한다.',
 '기술형 스포츠의 기본 기능을 파악하고 수행한다.',
 '자신의 기록을 향상하기 위해 끈기 있게 노력한다.',
 '전략형 스포츠의 의미와 유형을 이해한다.',
 '전략형 스포츠의 기본 기능을 파악하고 기본 전략을 게임에 적용한다.',
 '전략형 스포츠의 활동 방법과 기본 전략을 게임에 적용한다.',
 '생태형 스포츠의 의미와 유형을 이해한다.',
 '생태형 스포츠의 기본 기능을 파악하고 수행한다.',
 '바람, 파도 등 자연 요소의 변화에 신체를 적응시키며 지속적으로 도전한다.',
 '목표 달성을 위해 노력하고 상대의 기술을 인정한다.',
 '전통 표현의 기본 동작을 파악하고 표현한다.',
 '전통 표현의 기본 동작을 변형하여 표현한다.',
 '현대 표현의 의미와 유형을 이해한다.',
 '스포츠 표현의 기본 동작을 파악하고 표현한다.',
 '주제에 맞는 동작을 창작하고 발표한다.',
 '현대 표현의 기본 동작을 파악하고 표현한다.',
];

test('성취기준은 고시와 같은 49개이고, 번호가 빠지거나 겹치지 않는다',()=>{
 assert.equal(STANDARDS_3_4.length,23);assert.equal(STANDARDS_5_6.length,26);assert.equal(Object.keys(OFFICIAL).length,49);
 assert.deepEqual(STANDARDS_3_4.map(s=>s.code),Object.keys(OFFICIAL_3_4));assert.deepEqual(STANDARDS_5_6.map(s=>s.code),Object.keys(OFFICIAL_5_6));
 const domains={'01':'운동','02':'스포츠','03':'표현'} as const;
 for(const [grade,area,last] of [['4','01',6],['4','02',10],['4','03',7],['6','01',6],['6','02',12],['6','03',8]] as const){
  const codes=ALL_STANDARDS.filter(s=>s.code.startsWith(`[${grade}체${area}-`));
  assert.deepEqual(codes.map(s=>s.code),Array.from({length:last},(_,i)=>`[${grade}체${area}-${String(i+1).padStart(2,'0')}]`));
  for(const s of codes){assert.equal(s.domain,domains[area],s.code);assert.equal(s.gradeGroup,grade==='4'?'3~4학년군':'5~6학년군',s.code);}
 }
});
for(const [code,sentence] of Object.entries(OFFICIAL))test(`${code} 문장은 고시와 한 글자도 다르지 않다`,()=>{
 assert.equal(ALL_STANDARDS.find(s=>s.code===code)?.text,sentence);assert.equal(standardText(code),sentence);
});
test('지식·이해, 과정·기능, 가치·태도 칸에는 그 학년군·영역의 고시 내용 요소만 적는다',()=>{
 for(const s of ALL_STANDARDS)for(const key of ['knowledge','process','attitude'] as const)assert.ok(ELEMENTS[`${s.gradeGroup} ${s.domain}`][key].includes(s[key]),`${s.code} ${key}: ${s[key]}`);
});
test('고시에 없는 옛 문장은 앱 어디에도 남아 있지 않다',()=>{
 assert.equal(OLD_SENTENCES.length,42);
 for(const {path,text} of SOURCES)for(const old of OLD_SENTENCES)assert.ok(!text.includes(old.replace(/\.$/,'')),`${path}: ${old}`);
 assert.equal(standardText(PENDING_CURRICULUM_CODE),'');assert.equal(standardText('[2체01-01]'),'','없는 번호에는 문장을 지어내지 않는다');
});
test('src에 적힌 성취기준 번호는 모두 고시에 있는 번호다',()=>{
 for(const {path,text} of SOURCES)for(const [code] of text.matchAll(/\[\d체\d{2}-\d{2}\]/g))assert.ok(code in OFFICIAL,`${path}: ${code}`);
});

test('활동에 적힌 번호는 고시 문장과 갈래가 맞는다',()=>{
 const KINDS=['기술형','전략형','생태형'] as const;
 for(const game of AVAILABLE_GAMES){
  const sentence=standardText(game.achievement.code);if(!sentence)continue;
  for(const kind of KINDS)if(sentence.includes(`${kind} 스포츠`))assert.equal(game.sportType,kind,`${game.type}: ${sentence}`);
  // round 198: [6체03-01]은 표현 전체를 다루는 기준이라 갈래(전통·스포츠·현대)가 없다.
  if(!game.achievement.code.startsWith('[6체03')||game.achievement.code==='[6체03-01]')continue;
  const about=/민속|전통/.test(game.subCategory)?'전통 표현':/스포츠 표현/.test(game.subCategory)?'스포츠 표현':'현대 표현';
  assert.ok(sentence.startsWith(about),`${game.type}(${game.subCategory}): ${sentence}`);
 }
 const code=(id:string)=>GAMES.find(g=>g.type===id)!.achievement.code;
 for(const [id,want] of Object.entries({space_traveler:'[4체03-02]',rhythm_clapping:'[4체03-05]',kpop_easy_challenge:'[4체03-05]',ribbon_gymnast:'[4체03-06]',art_gallery_critic:'[4체03-07]',
  talchum_korea:'[6체03-04]',ganggangsullae:'[6체03-04]',world_folk_dance:'[6체03-04]',musical_scene_maker:'[6체03-07]',flashmob_creator:'[6체03-07]','compass-azimuth':'[4체02-07]','tent-peg-hammer':'[4체02-07]'}))assert.equal(code(id),want,id);
});
test('활동 자료와 지도안 자료의 번호가 같다',()=>{
 for(const lesson of LESSON_GAME_CATALOG){const game=GAMES.find(g=>g.type===lesson.id);if(game)assert.equal(lesson.achievementCode,game.achievement.code,lesson.id);}
 assert.match(read('src/presentation/GamePlayPage.tsx'),/GAMES\.forEach\(g=>\{if\(GAME_TITLES\[g\.type\]\)GAME_TITLES\[g\.type\]\.code=g\.achievement\.code;\}\);/,'활동 화면의 번호도 활동 자료를 따른다');
});
test('추천 번호는 활동 영역·학년군과 맞고, 맞는 낱말이 없으면 해 보는 기준을 준다',()=>{
 for(const game of AVAILABLE_GAMES)for(const entry of teacherGuide(game).standards){
  // r181: 견주어 보았는데 맞는 번호가 없는 학년군은 비운다('none'). 그 밖에는 전처럼 한두 개다.
  assert.ok(entry.source==='none'?entry.standards.length===0:entry.standards.length>=1&&entry.standards.length<=2,game.type);
  for(const s of entry.standards)assert.equal(s.gradeGroup,entry.grade,game.type);
  if(entry.source==='suggested')for(const s of entry.standards){assert.equal(s.domain,game.domain,game.type);assert.doesNotMatch(s.text,/^(?:스포츠|(?:기술형|전략형|생태형) 스포츠|표현 활동)의 의미와 유형을 파악한다/,`${game.type}: 몸으로 하는 활동에 알기 기준을 먼저 붙이지 않는다`);}
 }
 for(const [pool,area] of [[STANDARDS_3_4,'운동'],[STANDARDS_3_4,'스포츠'],[STANDARDS_3_4,'표현'],[STANDARDS_5_6,'운동'],[STANDARDS_5_6,'스포츠'],[STANDARDS_5_6,'표현']] as const){
  const picked=pickStandards(pool.filter(s=>s.domain===area));assert.equal(picked.length,2);for(const s of picked)assert.ok(s,'기본 번호가 표에 있다');
 }
 // 전통 춤이 아닌 활동에 전통 표현 번호가 붙지 않는다(옛 번호의 뜻이 바뀐 자리).
 for(const game of AVAILABLE_GAMES.filter(g=>g.domain==='표현'&&!/민속|전통|탈춤|강강술래/.test(`${g.name}${g.desc}${g.subCategory}`)))for(const entry of teacherGuide(game).standards)for(const s of entry.standards)assert.doesNotMatch(s.text,/전통 표현/,game.type);
});

test('선생님 안내에는 번호와 고시 문장이 함께 나오고, 원문을 확인하라는 말이 있다',async()=>{
 const {TeacherGuidePanel}=await import('../src/presentation/components/TeacherGuidePanel');
 for(const id of ['talchum_korea','target','space-occupier']){
  const game=GAMES.find(g=>g.type===id)!,screen=textOf(await renderHtml(createElement(TeacherGuidePanel,{game})));
  for(const entry of teacherGuide(game).standards)for(const s of entry.standards)assert.ok(screen.includes(`${s.code} ${OFFICIAL[s.code]}`),`${id} ${s.code}`);
  assert.match(screen,/수업 전 원문 확인/);for(const s of ALL_STANDARDS)assert.ok(!screen.includes(`${s.code} ${s.subArea}`),'앱이 붙인 이름을 고시 말처럼 보이지 않는다');
 }
});
test('활동 화면의 번호 옆에는 고시 문장이, 앱이 쓴 설명은 따로 나온다',async()=>{
 const {PhysicalActivityLayout}=await import('../src/presentation/components/minigames/common/PhysicalActivityLayout');
 const html=textOf(await renderHtml(createElement(PhysicalActivityLayout,{title:'감정 온도계',emoji:'🌡️',domain:'표현',achievementCode:'[4체03-04]',achievementTitle:'느낌을 몸으로 표현하기',activityType:'짝',expectedMinutes:4,
  instructions:['첫 단계'],safetyItems:[{id:'a',text:'주변을 넓게 비워요'}],children:()=>null})));
 assert.ok(html.includes(`[4체03-04] ${OFFICIAL['[4체03-04]']} ${STANDARD_CHECK_NOTE}`),html.slice(0,400));
 const layout=read('src/presentation/components/minigames/common/ExpressionActivityLayout.tsx'),dialog=layout.slice(layout.indexOf('성취기준 세부 모달'),layout.indexOf('확인\n'));
 assert.match(layout,/const official = standardText\(game\.achievement\.code\);/);
 assert.match(dialog,/&ldquo;\{official\}&rdquo;/);assert.doesNotMatch(dialog,/&ldquo;\{game\.achievement\.desc\}/,'앱이 쓴 설명을 따온 글처럼 보이지 않는다');
 const order=['{official}','{STANDARD_CHECK_NOTE}','이 활동에서는</p>','{game.achievement.title}','{game.achievement.desc}'].map(part=>dialog.indexOf(part));
 assert.ok(order.every((at,i)=>at>0&&(!i||at>order[i-1])),order.join());
 assert.doesNotMatch(read('src/presentation/GameHub.tsx'),/activeAchievement/);
 assert.doesNotMatch(SOURCES.map(s=>s.text).join('\n'),/성취기준 완전 연계/);
});
test('지도안에는 고시 문장과 내용 요소가 그대로 나오고, 복사한 글에도 원문을 확인하라는 말이 간다',()=>{
 for(const [grade,domain] of [['3~4학년군','운동'],['3~4학년군','표현'],['5~6학년군','스포츠'],['5~6학년군','표현']] as const){
  const plan=generateLessonPlan(grade,40,domain,'','자동 추천',24,'자동','모둠별 1대',[],null,'auto'),{standards,knowledge,process,attitude}=plan.curriculum;
  assert.ok(standards.length);for(const s of standards)assert.equal(s.text,OFFICIAL[s.code]);
  const elements=ELEMENTS[`${grade} ${domain}`];assert.ok(elements.knowledge.includes(knowledge),knowledge);assert.ok(elements.process.includes(process),process);assert.ok(elements.attitude.includes(attitude),attitude);
 }
 const screen=read('src/presentation/components/LessonPlanGeneratorV2.tsx');
 for(const name of ['planToText','planToMarkdown'])assert.match(screen.slice(screen.indexOf(`function ${name}(`)).split('\n}\n')[0],/\$\{STANDARD_CHECK_NOTE\}/,name);
 assert.match(screen,/※ \{STANDARD_CHECK_NOTE\}<\/p>/);assert.match(screen,/isLowGrade \? ' \(예시\)' : ''/,'앱이 쓴 1~2학년 말은 예시라고 적는다');
});
test('생활기록부 초안의 번호와 내용은 고시와 같고, 1~2학년에는 번호처럼 보이는 말을 적지 않는다',()=>{
 const group={id:'g1',group_name:'1모둠',score:300,completed_missions:['a'],is_defused:false} as unknown as RoomGroup;
 for(const gradeGroup of ['1~2학년','3~4학년군','5~6학년군'] as const)for(const domain of ['exercise','sports','expression'] as const){
  const [item]=generateNeisGroupComments([group],{gradeGroup,domain,missions:[],levels:{g1:'mid'}});
  if(gradeGroup==='1~2학년'){assert.deepEqual(item.standardCodes,[]);assert.match(item.standardTitle,/^즐거운 생활 연계 · /);assert.doesNotMatch(item.standardTitle,/\[/);continue;}
  assert.ok(item.standardCodes.length);assert.equal(item.standardTitle,item.standardCodes.map(code=>OFFICIAL[code]).join(' '));
  for(const code of item.standardCodes)assert.ok(code.startsWith(gradeGroup==='3~4학년군'?'[4체':'[6체')&&code.includes({exercise:'체01',sports:'체02',expression:'체03'}[domain]),code);
  assert.doesNotMatch(item.standardTitle,/전통 표현/);
 }
});

test('종목 교실 규칙은 틀린 아이를 빼지 않고 다시 하게 한다',()=>{
 const all=JSON.stringify(SPORT_EVENT_DATA);assert.doesNotMatch(all,/탈락|퇴장|살아남/);
 const rules=(id:string)=>SPORT_EVENT_DATA.find(e=>e.id===id)!;
 assert.match(rules('weightlifting').rules.join(' '),/자세를 고쳐 다시 버텨요/);assert.match(rules('breaking').rules.join(' '),/흔들리거나 웃어도 괜찮아요\. 다음 음악에 다시 해요\./);assert.match(rules('fencing').rules.join(' '),/다시 익힌 뒤 이어서 해요/);
 // 다른 자료에 '탈락'이 나오면 '없다'고 말하는 글이거나, 고르면 안 되는 답이거나, 화면에 나오지 않는 주석·정리 까닭이어야 한다.
 for(const {path,text} of SOURCES.filter(s=>/src\/(?:domain|data)\//.test(s.path)))for(const [line] of text.matchAll(/.*탈락.*/g))for(const [,around] of line.matchAll(/(탈락.{0,8})/g))
  assert.ok(/^탈락(?:은|이)? ?없|^탈락(?:하|시키)지/.test(around)||/^\s*(?:\/\/|\*)/.test(line)||/"reason"/.test(line)||/\|[^|]*탈락시키기[|']/.test(line),`${path}: ${around}`);
});

/** 학생 폰 화면을 가짜 부품으로 그려 놓고 단추를 누른다(진짜 서버 없이). */
type Node={type:unknown;props:Record<string,unknown>};
const phone=async(mine:Record<string,unknown>,others:Record<string,unknown>[]=[])=>{
 const cells:unknown[]=[],calls:{name:string;args:Record<string,unknown>}[]=[],queued:Record<string,unknown>[]=[];let at=0;
 const cell=(make:()=>unknown)=>{const i=at++;if(!(i in cells))cells[i]=make();return i;};
 const react={useState(first:unknown){const i=cell(()=>typeof first==='function'?(first as()=>unknown)():first);return [cells[i],(v:unknown)=>{cells[i]=typeof v==='function'?(v as(x:unknown)=>unknown)(cells[i]):v;}];},useRef:(first:unknown)=>cells[cell(()=>({current:first}))],useCallback:(fn:unknown)=>fn,useEffect(){}};
 const db:Record<string,unknown>={rpc:async(name:string,args:Record<string,unknown>)=>{calls.push({name,args});return {data:true,error:null};},from:()=>({update:(row:Record<string,unknown>)=>({eq:async()=>{Object.assign(mine,row);return {error:null};}})})};
 const room={scores:[mine,...others],gameRoom:{id:'r1',name:'옛 방',status:'playing'},template:{id:'t',name:'옛 방',buttons:[{id:'m',title:'줄넘기 열 번',points:10,cooldown:0,icon:'Star',color:'x'}]},loading:false,error:null,gone:false,reconnecting:false,refresh(){}};
 const paths=['domain/koreanParticle','domain/flagship','domain/signatureGames','domain/guidedMission','domain/guidedReflection','domain/ranking','application/sendWithin'];
 const parts:Record<string,unknown>={...Object.fromEntries(await Promise.all(paths.map(async path=>[path.split('/')[1],await import(`../src/${path}.ts`)]))),glossary,
  useGameLogic:{useGameLogic:()=>room},'react-router-dom':{useParams:()=>({roomId:'r1',groupId:'g1'}),useNavigate:()=>()=>{},Link:'a'},studentHandover:{studentHandover:{listen(){}}},useGameTimer:{useGameTimer:()=>({timeLeft:200,isTimeUp:false,mins:'03',secs:'20'})},
  useGuidedSubmission:{useGuidedSubmission:()=>({receipt:null})},useSyncQueue:{useSyncQueue:()=>({enqueueAction:(a:Record<string,unknown>)=>{queued.push(a);},isOnline:true,queueLength:0,isSyncing:false,storageAvailable:true,syncWarning:null})},
  useOutdoorMode:{useOutdoorMode:()=>({isOutdoorMode:false,toggleOutdoorMode(){}})},useWakeLock:{useWakeLock:()=>({isActive:false})},useModalDialog:{useModalDialog:()=>({})},browserStorage:{readStorage:()=>null,writeStorage(){},removeStorage(){}},
  soundEffects:{sfxCoin(){},sfxPop(){},sfxStop(){},sfxSuccess(){},unlockAudio(){}},classroomSounds:{timeJustEnded:()=>false},icons:{GameIcons:new Proxy({},{get:()=>'i'})},supabase:{supabase:db}};
 const out:Record<string,unknown>={},jsx=(type:unknown,props:Record<string,unknown>)=>({type,props}),el={addEventListener(){},removeEventListener(){}};
 const code=ts.transpileModule(read('src/presentation/MobileMissionView.tsx'),{fileName:'MobileMissionView.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(code,{exports:out,require:(name:string)=>({react:{...react,default:react},'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'f'},'react-dom':{createPortal:(n:unknown)=>n}} as Record<string,unknown>)[name]??parts[name.split('/').at(-1)!]??new Proxy({},{get:()=>'x'}),
  navigator:{onLine:true},document:{...el,body:null},window:{...el},crypto:globalThis.crypto,Date,Promise,Error,setTimeout:()=>0,clearTimeout(){}});
 const nodes=(node:unknown):Node[]=>{if(Array.isArray(node))return node.flatMap(nodes);if(!node||typeof node!=='object'||!('type' in node))return [];const n=node as Node;return [n,...(typeof n.type==='function'?nodes((n.type as(p:unknown)=>unknown)(n.props)):Object.values(n.props??{}).flatMap(nodes))];};
 const words=(node:unknown):string=>Array.isArray(node)?node.map(words).join(' '):typeof node==='string'||typeof node==='number'?String(node):node&&typeof node==='object'&&'props' in node?words((node as Node).props.children):'';
 const draw=()=>{at=0;return nodes((out.MobileMissionView as()=>unknown)());};
 const settle=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
 return {calls,queued,text:()=>draw().map(n=>['p','h1','h2','h3','span','button'].includes(String(n.type))?words(n):'').join(' '),
  async press(label:RegExp,nth=0){const found=draw().filter(n=>n.type==='button'&&label.test(words(n)))[nth];assert.ok(found,`${label} 단추`);assert.notEqual(found.props.disabled,true,`${label} 누를 수 있다`);void(found.props.onClick as()=>void)();await settle();}};
};
const GROUP={id:'g1',group_name:'1모둠',score:1000,completed_missions:[],badges:[],stats:{items_bought:3},is_hacked:false,item_buff_until:null,avatar:'Star'};
test('학생 상점에는 남을 방해하는 상품이 없고, 남은 상품은 그대로 살 수 있다',async()=>{
 const me={...GROUP},p=await phone(me,[{...GROUP,id:'g2',group_name:'2모둠',score:2000},{...GROUP,id:'g3',group_name:'3모둠',score:100}]);
 await p.press(/상점/);const shop=p.text();
 for(const name of ['점수 2배 물약','쿨다운 감소 포션','보너스 요정','기부 천사','시간술사의 시계'])assert.ok(shop.includes(name),name);
 assert.doesNotMatch(shop,/도둑|먹물|해킹|가져옵니다|가립니다|잠금 상태/);
 const prices=shop.match(/\d+ ?점(?=\s|$)/g);assert.ok(prices);
 await p.press(/^\s*100 점\s*$/);await p.press(/네, 할게요/);
 assert.deepEqual(p.calls.map(c=>[c.name,c.args.effect,c.args.target_uuid]),[['classroom_effect','donate','g3']],'선물은 가장 점수가 낮은 모둠에 간다');
 await p.press(/^\s*200 점\s*$/,1);await p.press(/네, 할게요/);assert.equal(p.calls[1].args.effect,'time');
 await p.press(/^\s*150 점\s*$/);await p.press(/네, 할게요/);assert.deepEqual(p.queued.map(q=>(q.payload as {amount:number}).amount),[-150]);
 assert.deepEqual([...new Set(p.calls.map(c=>c.name))],['classroom_effect']);
 const source=read('src/presentation/MobileMissionView.tsx');assert.doesNotMatch(source,/attack_group|'steal'|'blind'|is_blinded_until/);
});
test('옛 방에서 가려지거나 잠긴 기록이 남아 있어도 화면이 열리고 풀고 나올 수 있다',async()=>{
 const blinded=await phone({...GROUP,is_blinded_until:new Date(Date.now()+60_000).toISOString()});
 assert.match(blinded.text(),/줄넘기 열 번/,'옛 앱이 남긴 가림 기록은 더는 화면을 가리지 않는다');
 const locked={...GROUP,is_hacked:true},p=await phone(locked);assert.doesNotMatch(p.text(),/줄넘기 열 번/);
 await p.press(/백신 구매/);await p.press(/네, 할게요/);assert.equal(locked.is_hacked,false);assert.match(p.text(),/줄넘기 열 번/);
});
