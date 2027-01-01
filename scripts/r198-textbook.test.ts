// 교과서와 잇기: 단원으로 찾기, 마무리 질문, 활동지, 새 종목·춤, 생각 놀이, 학기 계획 (2027-01-01)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {nodesOf,renderPage} from './home-for-test';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {THEME_BOOKS,TOPIC_UNITS,TEXTBOOK_UNITS,UNIT_GRADES,matchUnits,unitsOf} from '../src/data/textbookUnits';
import {LOW_GRADE_STANDARDS as LOW_STANDARDS,LOW_STANDARDS_CHECKED,LOW_STANDARD_NOTE} from '../src/data/lowGradeStandards';
import {lowStandardOf} from '../src/domain/lowStandardOf';
import {activityClosing} from '../src/domain/activityClosing';
import {WORKSHEETS,worksheetsFor} from '../src/domain/worksheets';
import {COURSES} from '../src/domain/courses/index';
import {ALL_STANDARDS} from '../src/data/curriculumStandards';
import {reviewedCodes} from '../src/domain/reviewedStandards';
import {THINK_PACKS,THINK_PLAYS,thinkMinutes} from '../src/domain/think/index';
import {THINK_DONE_SECONDS,thinkResult} from '../src/domain/think/thinkResult';
import {TERM_HOURS,TERM_WEEKS,defaultTermUnits,moveUnit,parseTermChoice,resetUnits,spareUnits,termQuestions,termRows,termUnitIds,withUnits,DEFAULT_TERM} from '../src/domain/termPlan';
import {WATCH_TALK,watchTalkFor} from '../src/domain/watchTalk';
import {teacherGuide} from '../src/domain/teacherGuide';
import {errorId} from '../src/domain/errorCounts';

const GAMES=new Map(AVAILABLE_GAMES.map(g=>[g.type,g]));
const BANNED=/사고가 준|운동량|체력이 늘|완전 연계|증명|눈을 감은|어깨 너머|몸무게를 재|뚱뚱|날씬|다이어트/;

test('교과서 단원: 주제책 16권과 3~6학년 단원마다 실제로 있는 활동만, 그 학년이 하는 활동만 이어 둔다',()=>{
 assert.equal(THEME_BOOKS.length,16);assert.equal(new Set(TEXTBOOK_UNITS.map(u=>u.id)).size,TEXTBOOK_UNITS.length);
 for(const g of [1,2] as const)for(const t of ['1학기','2학기'])assert.equal(THEME_BOOKS.filter(b=>b.grade===g&&b.group===t).length,4,`${g}학년 ${t}`);
 for(const u of TEXTBOOK_UNITS){
  assert.equal(new Set(u.ids).size,u.ids.length,`${u.id} 겹침`);assert.ok(u.ids.length>=(u.prep?2:3),`${u.id} ${u.ids.length}개`);
  const band=u.grade<=2?'1~2학년':u.grade<=4?'3~4학년군':'5~6학년군';
  for(const id of u.ids){const g=GAMES.get(id);assert.ok(g,`${u.id}: 없는 활동 ${id}`);assert.ok(g.grades.includes(band),`${u.id}: ${id}는 ${band} 활동이 아니다`);}
 }
 for(const g of [3,4,5,6] as const)assert.deepEqual([...new Set(unitsOf(g).map(u=>u.group))].sort(),['스포츠','운동','표현'],`${g}학년 세 영역`);
 assert.equal(TOPIC_UNITS.length+16,TEXTBOOK_UNITS.length);
 assert.ok(matchUnits('4학년 공 주고받기').some(u=>u.id==='u4-pass'));assert.equal(matchUnits('공').length,0,'한 글자로는 찾지 않는다');
});
test('1~2학년 기준은 여덟 개이고, 원문과 견주기 전이라는 말이 붙는다',()=>{
 assert.deepEqual(LOW_STANDARDS.map(s=>s.code),['01-01','01-02','02-02','02-03','03-01','03-02','04-02','04-03'].map(n=>`[2즐${n}]`));
 assert.equal(LOW_STANDARDS_CHECKED,false);assert.match(LOW_STANDARD_NOTE,/추천/);
 // 고시 원문과 견주기 전에는 선생님 안내와 지도안 어디에도 나오지 않는다.
 for(const g of AVAILABLE_GAMES)assert.equal(teacherGuide(g).lowStandard,null,g.type);
 assert.match(readFileSync('src/domain/lessonPlan.ts','utf8'),/lowStandard: LOW_STANDARDS_CHECKED && /);
 for(const g of AVAILABLE_GAMES.filter(g=>g.type.startsWith('low-')))assert.ok(lowStandardOf(g),g.type);
 assert.equal(new Set(AVAILABLE_GAMES.filter(g=>g.type.startsWith('low-')).map(g=>lowStandardOf(g)!.code)).size>=5,true);
 assert.doesNotMatch(readFileSync('src/application/neisGenerator.ts','utf8'),/2즐0/,'확인 전 번호는 생활기록 문장에 넣지 않는다');
});
test('모든 활동에 마무리 질문 하나와 볼 것 하나가 있다',()=>{
 for(const g of AVAILABLE_GAMES){const c=activityClosing(g.type);assert.ok(c,g.type);assert.match(c.question,/\?$/,g.type);assert.match(c.look,/가$/,`${g.type} ${c.look}`);assert.ok(c.look.length<=34,`${g.type} ${c.look}`);}
});
test('학생 활동지: 이름 칸이 없고, 함께 쓰는 활동이 실제로 있다',()=>{
 assert.ok(WORKSHEETS.length>=10);
 for(const w of WORKSHEETS){assert.doesNotMatch(JSON.stringify(w.blocks),/내 이름|이름:|몸무게/,w.id);if(w.id!=='ws-term-look')assert.ok(w.with.length,w.id);for(const id of w.with){assert.ok(GAMES.has(id),`${w.id}: ${id}`);assert.ok(worksheetsFor(id).some(x=>x.id===w.id));}}
 const page=readFileSync('src/presentation/components/WorksheetPage.tsx','utf8');assert.match(page,/____번/);assert.doesNotMatch(page,/이름:|이름 \(/);
});
test('새 종목 8 · 춤 7 · 한 가지만 바꿔 다시 6',()=>{
 const n=(p:string)=>COURSES.filter(c=>c.pack===p).length;assert.deepEqual([n('newsport'),n('dance'),n('again')],[8,7,6]);
});
test('생각 놀이 16개: 장면 여섯 넘게, 답마다 까닭과 몸으로 해 볼 것이 있다',()=>{
 assert.equal(THINK_PLAYS.length,16);for(const p of THINK_PACKS)assert.ok(THINK_PLAYS.some(x=>x.pack===p.id));
 for(const p of THINK_PLAYS){
  const text=JSON.stringify(p);assert.doesNotMatch(text,BANNED,p.id);assert.equal(p.rules.length,3);assert.ok(p.scenes.length>=6&&p.scenes.length<=8,p.id);assert.ok(thinkMinutes(p)<=10,p.id);
  assert.ok(GAMES.has(p.id));assert.ok(!p.grades.includes('1~2학년' as never));
  for(const s of p.scenes){
   assert.ok(s.options.length>=2&&s.options.length<=3,p.id);assert.equal(new Set(s.options).size,s.options.length);assert.ok(s.answer===undefined||s.options[s.answer],s.ask);
   assert.ok(s.ask.length<=45,`${p.id} ${s.ask}`);assert.ok(s.why.length<=75,`${p.id} ${s.why} ${s.why.length}`);assert.ok(s.move.length<=45,`${p.id} ${s.move}`);for(const o of s.options)assert.ok(o.length<=22,`${p.id} ${o}`);
   if(s.board)assert.equal(s.board.ways.length,s.options.length,`${p.id} ${s.ask}: 화살표와 답의 수`);
   if(p.picture)assert.equal(typeof s.spot,'number');
  }
  // 답이 늘 같은 자리에 있으면 장면을 읽지 않고도 고른다.
  assert.ok(new Set(p.scenes.map(s=>s.answer)).size>=2,p.id);
  for(const [code,grade] of [[p.code,p.code?.startsWith('[4')?'3~4학년군':'5~6학년군'],[p.code6,'5~6학년군']] as const)if(code){const std=ALL_STANDARDS.find(s=>s.code===code);assert.ok(std,`${p.id} ${code}`);assert.equal(std.gradeGroup,grade);assert.ok(p.grades.includes(grade as never),p.id);}
 }
 // 위험 찾기 그림: 장면 여섯이 그림의 여섯 자리를 하나씩 본다.
 for(const p of THINK_PLAYS.filter(p=>p.picture))assert.deepEqual(p.scenes.map(s=>s.spot),[0,1,2,3,4,5]);
});
test('활동이 하나도 없던 성취기준 13개가 모두 채워졌다',()=>{
 const used=new Set(AVAILABLE_GAMES.flatMap(g=>reviewedCodes(g.type,g.achievement.code)??[]));
 const empty=['[4체01-03]','[4체02-01]','[4체02-02]','[4체02-08]','[4체03-01]','[6체01-03]','[6체01-06]','[6체02-01]','[6체02-03]','[6체02-07]','[6체03-01]','[6체03-03]','[6체03-05]'].filter(c=>!used.has(c));
 assert.deepEqual(empty,[]);
});
test('생각 놀이 기록: 맞힌 수를 남기지 않고, 머문 장면만 센다',()=>{
 const p=THINK_PLAYS[0],all=p.scenes.map(()=>THINK_DONE_SECONDS),none=p.scenes.map(()=>0);
 const full=thinkResult(p,{moved:all,seconds:300,seated:false});assert.equal(full.amount,100);assert.equal(full.details.completion,'complete');assert.equal(full.details.participation,'performed');
 const skip=thinkResult(p,{moved:none,seconds:3,seated:true});assert.equal(skip.amount,0);assert.equal(skip.details.participation,'observed');
 assert.doesNotMatch(JSON.stringify(full),/정답|맞힌|점수/);
 assert.match(errorId('crash','/play/think-food',()=>true),/think/);
});
test('학기 계획: 모든 학년·학기에서 시간이 꼭 맞고, 첫 시간은 약속, 마지막은 돌아보기',()=>{
 for(const grade of UNIT_GRADES)for(const term of [1,2] as const)for(const hours of TERM_HOURS){
  const c={...DEFAULT_TERM,grade,term,hours},rows=termRows(c);
  assert.equal(rows.reduce((n,r)=>n+r.lessons,0),TERM_WEEKS*hours);assert.equal(rows[0].kind,'start');assert.equal(rows.at(-1)!.kind,'end');assert.equal(rows.at(-1)!.weeks[1],TERM_WEEKS);
  assert.ok(rows.every((r,i)=>i===0||r.from===rows[i-1].to+1));assert.ok(rows.filter(r=>r.unit).length>=4);assert.ok(rows.every(r=>!r.unit?.prep));
 }
 // 두 학기를 합치면 시설이 필요 없는 단원이 빠짐없이 한 번씩 나온다.
 for(const g of UNIT_GRADES)assert.deepEqual([...defaultTermUnits(g,1),...defaultTermUnits(g,2)].sort(),unitsOf(g).filter(u=>!u.prep).map(u=>u.id).sort());
 const c=DEFAULT_TERM,ids=termUnitIds(c),moved=withUnits(c,moveUnit(ids,0,1));assert.deepEqual(termUnitIds(moved).slice(0,2),[ids[1],ids[0]]);assert.deepEqual(termUnitIds(resetUnits(moved)),ids);
 assert.deepEqual(moveUnit(ids,0,-1),ids);assert.ok(spareUnits(withUnits(c,ids.slice(1))).some(u=>u.id===ids[0]));
 const empty=termRows(withUnits(c,[]));assert.deepEqual(empty.map(r=>r.kind),['start','end']);assert.equal(empty.reduce((n,r)=>n+r.lessons,0),TERM_WEEKS*c.hours);
 assert.deepEqual(parseTermChoice(JSON.parse(JSON.stringify({v:1,...moved}))),moved);
 assert.deepEqual(parseTermChoice({grade:9,term:5,hours:'x',orders:{'4-1':['없는 단원',ids[0],ids[0]],'x':[1]}}),{...DEFAULT_TERM,orders:{'4-1':[ids[0]]}});
 for(const bad of [null,3,'x',[]])assert.deepEqual(parseTermChoice(bad),DEFAULT_TERM);
 for(const g of UNIT_GRADES)assert.equal(termQuestions(g).length,3);
});
test('보고 말하기 문장: 점수나 순위 없이 본 것을 말하고, 운동 영역에는 나오지 않는다',()=>{
 assert.equal(watchTalkFor({domain:'운동'}).length,0);assert.deepEqual(watchTalkFor({domain:'스포츠',sportType:'전략형'}),WATCH_TALK.스포츠);assert.doesNotMatch(watchTalkFor({domain:'스포츠',sportType:'기술형'}).join(' '),/상대|우리 편/,'상대가 없는 활동');assert.equal(watchTalkFor(undefined).length,0);
 for(const l of Object.values(WATCH_TALK).flat()){assert.match(l,/____/);assert.doesNotMatch(l,/점수|1등|못했|제일 잘/);}
 assert.match(readFileSync('src/presentation/TodayLesson.tsx','utf8'),/<WatchTalk id=/);assert.match(readFileSync('src/presentation/components/course/CoursePlay.tsx','utf8'),/<WatchTalk id=\{course\.id\}/);
});
test('화면: 단원으로 찾기, 생각 놀이 목록, 학기 계획이 열린다',async()=>{
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary'),{CoursesPage}=await import('../src/presentation/CoursesPage'),{TermPlanPage}=await import('../src/presentation/TermPlanPage'),{WeekPlanPage}=await import('../src/presentation/WeekPlanPage');
 const hub=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub'));
 // 단원 칸은 접어 둔 '조건' 안에 있어 첫 화면의 단추를 늘리지 않는다.
 const finder=hub.find(n=>'data-unit-finder' in n.attrs);assert.ok(finder);assert.ok(finder.parents.some(p=>'data-conditions' in p.attrs));
 const cards=nodesOf(await renderPage(createElement(CoursesPage),'/hub/courses')).filter(n=>'data-think-card' in n.attrs);assert.equal(cards.length,16);
 const term=nodesOf(await renderPage(createElement(TermPlanPage),'/week/term'));assert.equal(term.filter(n=>'data-term-row' in n.attrs).length,termRows(DEFAULT_TERM).length);
 assert.ok(nodesOf(await renderPage(createElement(WeekPlanPage),'/week')).some(n=>n.attrs.href==='/week/term'));
});
