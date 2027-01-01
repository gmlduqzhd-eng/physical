// r181: 활동에 붙은 성취기준 번호를 활동 내용과 고시 문장에 견주어 다시 정했다.
// 선생님은 이 번호를 지도안에 그대로 옮겨 적으므로, 틀린 번호보다 '번호 없음'이 낫다.
import {COURSES} from '../src/domain/courses/index';
import {THINK_PLAYS} from '../src/domain/think/index';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createElement} from 'react';
import {renderHtml} from './render-for-test';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {ALL_LESSON_GAME_CATALOG,LESSON_GAME_CATALOG} from '../src/data/lessonGameCatalog';
import {ALL_STANDARDS,findStandards} from '../src/data/curriculumStandards';
import {PENDING_CURRICULUM_CODE} from '../src/domain/curriculumCode';
import {NO_STANDARD_ACTIVITIES,NO_STANDARD_NOTE,OTHER_GRADE_STANDARD,REVIEWED_STANDARDS,reviewedCodes} from '../src/domain/reviewedStandards';
import {generateLessonPlan,pickStandards} from '../src/domain/lessonPlan';
import {teacherGuide} from '../src/domain/teacherGuide';
import {EXPRESSION_GAMES} from '../src/presentation/components/minigames/expression/expressionGamesData';
import {CURRICULUM_GAMES_META} from '../src/presentation/components/minigames/curriculum/curriculumGamesMeta';
import {DESK_QUEST_META} from '../src/domain/deskBallQuests';

const ROOT=new URL('../',import.meta.url).pathname;
const read=(path:string)=>readFileSync(join(ROOT,path),'utf8');
const STANDARD=new Map(ALL_STANDARDS.map(s=>[s.code,s]));
const GAME=new Map(GAMES.map(g=>[g.type,g]));
const GRADES=['3~4학년군','5~6학년군'] as const;
const gradeOf=(code:string)=>code.startsWith('[4체')?'3~4학년군':code.startsWith('[6체')?'5~6학년군':null;
const sourceFiles=(dir:string):string[]=>readdirSync(join(ROOT,dir)).flatMap(name=>{const path=`${dir}/${name}`;return statSync(join(ROOT,path)).isDirectory()?sourceFiles(path):/\.tsx?$/.test(name)?[path]:[];});
/** GamePlayPage 표에 손으로 적힌 번호(활동 화면 머리의 '성취기준 …'). */
const playLiterals=()=>{const src=read('src/presentation/GamePlayPage.tsx');const table=src.slice(src.indexOf('const GAME_TITLES'),src.indexOf('EXPEDITION_BY_ID.forEach'));return [...table.matchAll(/^\s*'?([\w-]+)'?:\s*\{[^\n]*?code:\s*'([^']+)'/gm)].map(m=>[m[1],m[2]] as const);};

test('쓰이는 번호는 모두 고시 49개 안에 있거나 "연계 확인 필요"다',()=>{
 assert.equal(ALL_STANDARDS.length,49);
 const used:[string,string][]=[...GAMES.map(g=>[g.type,g.achievement.code] as [string,string]),...ALL_LESSON_GAME_CATALOG.map(l=>[l.id,l.achievementCode] as [string,string]),
  ...EXPRESSION_GAMES.map(g=>[g.id,g.achievement.code] as [string,string]),...Object.values(CURRICULUM_GAMES_META).map(g=>[g.id,g.code] as [string,string]),
  ...Object.entries(DESK_QUEST_META).map(([id,m])=>[id,m.achievement.code] as [string,string]),...playLiterals().map(([id,code])=>[id,code] as [string,string]),...Object.entries(OTHER_GRADE_STANDARD)];
 assert.ok(used.length>=GAMES.length*2+60,`번호 자리를 실제로 훑었다(${used.length})`);
 for(const [id,code] of used)assert.ok(code===PENDING_CURRICULUM_CODE||STANDARD.has(code),`${id}: ${code}`);
 // 소스 어디에 적힌 번호든(글·주석 포함) 체육 번호는 49개 안에 있다. 1~2학년 번호([2즐..]·[2바..])와 2028년 번호는 저장소에 근거 자료가 없어 쓰지 않는다.
 const others=new Set<string>();
 for(const file of sourceFiles('src'))for(const [code] of read(file).matchAll(/\[\d[가-힣]{1,2}\d{2}-\d{2}\]/g)){
  // round 198: 즐거운 생활 번호는 자료 파일과 고르는 파일에만 있고, 고시 원문과 견주기 전이라 화면에 나오지 않는다(r198 검사가 지킨다).
  if(['src/data/lowGradeStandards.ts','src/domain/lowStandardOf.ts'].includes(file)&&/^\[2즐/.test(code))continue;
  if(/^\[\d체/.test(code))assert.ok(STANDARD.has(code),`${file}: ${code}`);else others.add(`${file} ${code}`);
 }
 // 체육이 아닌 번호는 몸으로 하는 코딩의 실과 번호 두 개뿐이다(실과 원문은 저장소에 없어 확인하지 못했다. 새로 늘리지 않는다).
 assert.deepEqual([...others].sort(),['src/domain/bodyCoding.ts [6실05-01]','src/domain/bodyCoding.ts [6실05-02]','src/presentation/components/minigames/PartnerRobotLab.tsx [6실05-01]','src/presentation/components/minigames/PartnerRobotLab.tsx [6실05-02]']);
});

test('번호의 학년군과 활동의 학년군이 맞는다',()=>{
 for(const game of GAMES){
  const code=game.achievement.code;if(code===PENDING_CURRICULUM_CODE)continue;
  const standard=STANDARD.get(code)!;
  assert.equal(standard.gradeGroup,gradeOf(code),code);
  assert.ok(game.grades.includes(standard.gradeGroup),`${game.type}: ${code}는 ${standard.gradeGroup} 번호인데 활동 학년은 ${game.grades.join(', ')}`);
  assert.equal(standard.domain,game.domain,`${game.type}: ${code}`);
 }
 // 1~2학년만 하는 활동에는 체육 번호가 없다.
 for(const game of GAMES.filter(g=>g.grades.every(grade=>grade==='1~2학년')))assert.equal(game.achievement.code,PENDING_CURRICULUM_CODE,game.type);
 // 다른 학년군 번호: 활동 자료의 번호가 맡지 않는 학년군 것이어야 하고, 영역과 스포츠 유형도 활동과 같다.
 for(const [id,code] of Object.entries(OTHER_GRADE_STANDARD)){
  const game=GAME.get(id),standard=STANDARD.get(code)!;assert.ok(game,id);
  const own=STANDARD.get(game.achievement.code);assert.ok(own,`${id}: 활동 자료에 번호가 있어야 다른 학년군 번호를 둔다`);
  assert.notEqual(standard.gradeGroup,own.gradeGroup,id);assert.ok(game.grades.includes(standard.gradeGroup),id);assert.equal(standard.domain,game.domain,id);
  const type=/(기술형|전략형|생태형) 스포츠/.exec(standard.text)?.[1];if(type)assert.equal(game.sportType,type,id);
 }
 for(const id of NO_STANDARD_ACTIVITIES)assert.equal(GAME.get(id)?.achievement.code,PENDING_CURRICULUM_CODE,id);
 // 선생님 안내에 나오는 번호는 그 줄의 학년군 것이다.
 for(const game of AVAILABLE_GAMES)for(const entry of teacherGuide(game).standards)for(const s of entry.standards){assert.equal(gradeOf(s.code),entry.grade,game.type);assert.equal(s.gradeGroup,entry.grade,game.type);}
});

test('활동 자료·지도안 자료·활동 화면 세 곳의 번호가 같다',()=>{
 let lessons=0;
 for(const lesson of ALL_LESSON_GAME_CATALOG){const game=GAME.get(lesson.id);assert.ok(game,lesson.id);assert.equal(lesson.achievementCode,game.achievement.code,`지도안 자료 ${lesson.id}`);lessons++;}
 assert.ok(lessons>=LESSON_GAME_CATALOG.length&&LESSON_GAME_CATALOG.length>200);
 assert.deepEqual(AVAILABLE_GAMES.filter(g=>!LESSON_GAME_CATALOG.some(l=>l.id===g.type)).map(g=>g.type),[],'살아 있는 활동은 모두 지도안 자료에 있다');
 const literals=playLiterals();assert.ok(literals.length>=68,`활동 화면 표를 읽었다(${literals.length})`);
 for(const [id,code] of literals){const game=GAME.get(id);assert.ok(game,`활동 화면 ${id}`);assert.equal(code,game.achievement.code,`활동 화면 ${id}`);}
 // 활동 화면에 따로 적힌 번호(미니게임 틀)도 같다.
 for(const [file,id] of [['PartnerRobotLab','partner-robot-lab'],['EmotionThermometer','emotion-thermometer']] as const){
  const src=read(`src/presentation/components/minigames/${file}.tsx`),code=/achievementCode="([^"]+)"/.exec(src)?.[1];
  assert.equal(code,GAME.get(id)!.achievement.code,file);
  for(const [other] of src.matchAll(/\[\d체\d{2}-\d{2}\]/g))assert.equal(other,code,`${file}: 글에 적힌 번호도 같다`);
 }
});

test('이번에 견주어 고친 번호',()=>{
 const code=(id:string)=>GAME.get(id)!.achievement.code;
 // 재지 않는 활동에 '측정' 번호를, 한 번 하는 활동에 '끈기 있게 규칙적으로' 번호를 붙이지 않는다.
 for(const id of ['squat','plank','one_leg','fitness','shuttle-run-beep'])assert.equal(code(id),'[4체01-02]',id);
 // round 194: 기록을 재고 다시 재 보는 5~6학년 체력 수업(course-fit-)만 '체력을 측정' 번호를 쓴다.
 for(const game of AVAILABLE_GAMES)if(!game.type.startsWith('course-fit-'))assert.notEqual(game.achievement.code,'[6체01-02]',`${game.type}: 체력을 재는 활동이 아니다`);
 // 신호등 걷고 멈추기는 민속놀이(생태형)가 아니라 빠르기를 바꾸는 기본 움직임이다.
 assert.equal(code('red_green'),'[4체02-03]');
 // 시간 어림·순서 기억·신체 느낌 살피기에는 맞는 번호가 없다.
 for(const id of ['stopwatch','memory','pulse-detective']){assert.equal(code(id),PENDING_CURRICULUM_CODE,id);assert.ok(teacherGuide(GAME.get(id)!).standards.every(s=>s.source==='none'&&s.standards.length===0),id);}
 // 정해진 기본 동작을 따라 하는 활동은 '구성하여 발표'(-03)가 아니라 '기본 동작'(-02)이다.
 for(const id of ['cheerleading_team','music_jumprope','taebo_fitness'])assert.equal(code(id),'[6체03-02]',id);
 const of=(id:string,grade:typeof GRADES[number])=>teacherGuide(GAME.get(id)!).standards.find(s=>s.grade===grade)!;
 // 신호 대장·깜짝 얼음의 5~6학년군: 협력·의지 태도 번호([6체02-10]·[6체02-11])가 붙지 않는다.
 for(const id of ['sig-signal-captain','sig-surprise-freeze']){
  assert.deepEqual(of(id,'3~4학년군').standards.map(s=>s.code),['[4체02-03]'],id);
  assert.equal(of(id,'5~6학년군').source,'none',id);assert.deepEqual(of(id,'5~6학년군').standards,[],id);
 }
 assert.deepEqual(of('sig-boss-raid','5~6학년군').standards.map(s=>s.code),['[6체01-05]']);
 assert.deepEqual(of('target','5~6학년군').standards.map(s=>s.code),['[6체02-02]']);
 assert.deepEqual(of('badminton-drop-clear','5~6학년군').standards.map(s=>s.code),['[6체02-06]']);
 assert.equal(of('base-running-decide','3~4학년군').source,'none');
 assert.deepEqual(of('base-running-decide','5~6학년군').standards.map(s=>s.code),['[6체02-06]']);
});

test('견주어 본 활동에는 정한 번호만 쓰고, 낱말로 비슷한 번호를 채우지 않는다',()=>{
 let reviewedCount=0;
 for(const game of AVAILABLE_GAMES){
  const reviewed=reviewedCodes(game.type,game.achievement.code),lesson=LESSON_GAME_CATALOG.find(l=>l.id===game.type)!;
  if(!reviewed){assert.equal(game.achievement.code,PENDING_CURRICULUM_CODE,game.type);assert.ok(teacherGuide(game).standards.every(s=>s.source==='suggested'&&s.standards.length>=1&&s.standards.length<=2),game.type);continue;}
  reviewedCount++;
  for(const grade of GRADES){
   // 지도안: 선생님이 어느 영역을 골라도 정한 번호 밖의 것은 나오지 않는다.
   for(const domain of ['운동','스포츠','표현'] as const)for(const s of pickStandards(findStandards(grade,domain),lesson))assert.ok(reviewed.includes(s.code),`${game.type} ${grade} ${domain}: ${s.code}`);
   const entry=teacherGuide(game).standards.find(s=>s.grade===grade);
   if(!game.grades.includes(grade)){assert.equal(entry,undefined,game.type);continue;}
   const want=reviewed.filter(code=>gradeOf(code)===grade);
   assert.deepEqual(entry!.standards.map(s=>s.code),want,`${game.type} ${grade}`);assert.ok(want.length<=1,game.type);
   assert.equal(entry!.source,want.length?'data':'none',`${game.type} ${grade}`);
   // 활동의 영역 이름표와 번호의 영역이 다를 수 있어(r195), 지도안을 실제로 만들어 견준다.
   assert.deepEqual(generateLessonPlan(grade,40,'자동','','자동 추천',24,'체육관','교사용 1대',[],lesson,'manual' as never).curriculum.standards.map(s=>s.code),want,`${game.type} ${grade}: 지도안도 같다`);
  }
 }
 assert.equal(reviewedCount,49+COURSES.filter(c=>c.code).length+THINK_PLAYS.filter(p=>p.code).length+Object.keys(REVIEWED_STANDARDS).length+2,'견주어 본 살아 있는 활동 수');
 // 활동을 고르지 않은 지도안은 전처럼 영역 기본 번호 두 개를 준다.
 for(const grade of GRADES)for(const domain of ['운동','스포츠','표현'] as const)assert.equal(pickStandards(findStandards(grade,domain)).length,2);
});

test('맞는 번호가 없으면 지도안과 선생님 안내가 그렇게 말한다',async()=>{
 const lesson=LESSON_GAME_CATALOG.find(l=>l.id==='sig-signal-captain')!;
 const plan=(grade:string)=>generateLessonPlan(grade as never,40,'스포츠' as never,'','자동 추천' as never,24,'체육관' as never,'교사 화면 1대' as never,[],lesson,'manual' as never);
 const upper=plan('5~6학년군');
 assert.deepEqual(upper.curriculum.standards,[]);assert.equal(upper.curriculum.knowledge,'');assert.equal(upper.curriculum.process,'');assert.equal(upper.curriculum.attitude,'');
 const middle=plan('3~4학년군');
 assert.deepEqual(middle.curriculum.standards.map(s=>s.code),['[4체02-03]']);assert.ok(middle.curriculum.knowledge);
 // 화면·글·마크다운 세 곳 모두: 번호가 없으면 안내 말을 적고, 빈 내용 요소 칸은 그리지 않는다.
 const screen=read('src/presentation/components/LessonPlanGeneratorV2.tsx');
 assert.match(screen,/standards\.length === 0 \? \(\s*<p[^>]*data-no-standard>※ \{NO_STANDARD_NOTE\}<\/p>/);
 assert.match(screen,/\{plan\.curriculum\.knowledge && <div className="grid grid-cols-3/);
 assert.match(screen,/standards\.length \? `※ \$\{STANDARD_CHECK_NOTE\}\\n` : `※ \$\{NO_STANDARD_NOTE\}\\n`/);
 assert.match(screen,/\} else \{\s*md \+= `※ \$\{NO_STANDARD_NOTE\}\\n\\n`;/);
 assert.match(screen,/if \(plan\.curriculum\.knowledge\) \{\s*md \+= `\| 지식·이해/);
 assert.match(NO_STANDARD_NOTE,/찾지 못했어요\..*골라 적어 주세요\.$/);assert.doesNotMatch(NO_STANDARD_NOTE,/[A-Za-z!]/);
 const {TeacherGuidePanel}=await import('../src/presentation/components/TeacherGuidePanel');
 const text=async(id:string)=>(await renderHtml(createElement(TeacherGuidePanel,{game:GAME.get(id)!}))).replace(/<[^>]+>/g,'');
 const captain=await text('sig-signal-captain');
 assert.ok(captain.includes('[4체02-03] 움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.'));
 assert.ok(captain.includes(`5~6학년군 · ${NO_STANDARD_NOTE}`));assert.doesNotMatch(captain,/\[6체|추천 성취기준/);
 const memory=await text('memory');
 assert.ok(memory.includes(`3~4학년군 · 5~6학년군 · ${NO_STANDARD_NOTE}`));assert.doesNotMatch(memory,/\[\d체|추천 성취기준/);
 const boss=await text('sig-boss-raid');
 assert.ok(boss.includes('[6체01-05] 체력 운동을 끈기 있게 규칙적으로 수행한다.'));assert.ok(!boss.includes(NO_STANDARD_NOTE));
});

test('번호 옆 말이 번호와 어긋나지 않는다',()=>{
 const play=read('src/presentation/GamePlayPage.tsx');
 // 활동 화면 머리의 '활동: …' 말에 재지 않는 활동을 '측정'이라 하거나, 번호와 다른 스포츠 유형을 적지 않는다.
 for(const [id] of playLiterals().filter(([id])=>AVAILABLE_GAMES.some(g=>g.type===id))){
  const line=new RegExp(`^\\s*'?${id}'?: \\{[^\\n]*$`,'m').exec(play)![0],target=/target: '([^']*)'/.exec(line)?.[1]??'';
  const sentence=STANDARD.get(GAME.get(id)!.achievement.code)?.text??'';
  if(!sentence.includes('측정'))assert.doesNotMatch(target,/측정/,id);
  const named=/(기술형|전략형|생태형)/.exec(target)?.[1];if(named)assert.ok(sentence.includes(named),`${id}: '${target}' ↔ ${sentence||'번호 없음'}`);
 }
 // 전통 표현 번호를 단 활동의 제목은 옛말 '민속 표현'이 아니라 고시의 '전통 표현'을 쓴다.
 for(const game of EXPRESSION_GAMES.filter(g=>/^\[6체03-0[45]\]$/.test(g.achievement.code))){assert.match(game.achievement.title,/전통 표현/,game.id);assert.doesNotMatch(game.achievement.title,/민속 표현/,game.id);}
});

test('지도안: 영역을 자동으로 두면 고른 활동의 영역과 목표를 따르고, 고른 영역에 없어도 이 학년군의 활동 번호는 적는다',async()=>{
 const game=(id:string)=>LESSON_GAME_CATALOG.find(g=>g.id===id)!;
 const make=(grade:string,domain:string,id:string)=>generateLessonPlan(grade as never,40,domain as never,'','자동 추천' as never,24,'체육관' as never,'교사 화면 1대' as never,[],game(id),'manual' as never);
 const auto=make('3~4학년군','자동','sig-signal-captain');assert.equal(auto.curriculum.domain,'스포츠');assert.doesNotMatch(JSON.stringify(auto),/체력 운동의 방법/);
 const other=make('3~4학년군','스포츠','squat');assert.deepEqual(other.curriculum.standards.map(s=>s.code),['[4체01-02]']);
 assert.deepEqual(make('5~6학년군','자동','sig-signal-captain').curriculum.standards,[],'이 학년군에 맞는 번호가 없으면 비워 둔다');
});
