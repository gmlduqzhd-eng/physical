import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {EMPTY_PROGRESS,MAP_TILES,addPlay,type ClassProgress} from '../src/domain/classProgress';
import {lessonMapLine} from '../src/domain/lessonMapMoment';

const read=(p:string)=>readFileSync(p,'utf8');
const t0=new Date(2026,10,19,9).getTime();
const plays=(n:number,from=t0):ClassProgress=>{let p=EMPTY_PROGRESS;for(let i=0;i<n;i++)p=addPlay(p,'sig-boss-raid',from+i*1000,`play-${from}-${i}`);return p;};

test('수업 끝 활동 발자국 한 줄: 이번 수업에 기록한 판만 세고, 기록이 없으면 적지 않는다',()=>{
 assert.equal(lessonMapLine(EMPTY_PROGRESS,t0,t0+60000),null);
 // 지난 수업 5판 + 이번 수업 3판
 let p=plays(5,t0-86400000);
 for(let i=0;i<3;i++)p=addPlay(p,'sig-signal-captain',t0+i*1000,`now-${i}`);
 assert.equal(lessonMapLine(p,t0,t0+60000),'활동 발자국이 3칸 찼어요!');
 // 수업 시간 밖의 판은 세지 않는다.
 assert.equal(lessonMapLine(p,t0+10000,t0+60000),null);
});

test('수업 끝 활동 발자국 한 줄: 한 바퀴를 채우거나 넘기면 그대로 말한다',()=>{
 let full=plays(MAP_TILES-3,t0-86400000);
 for(let i=0;i<3;i++)full=addPlay(full,'sig-boss-raid',t0+i*1000,`full-${i}`);
 assert.equal(lessonMapLine(full,t0,t0+60000),`활동 발자국 ${MAP_TILES}칸을 다 채웠어요!`);
 // 넘긴 판이 새 발자국의 첫 칸들이면 새로 찬 칸 수를 함께 적는다.
 let over=plays(MAP_TILES-1,t0-86400000);
 for(let i=0;i<3;i++)over=addPlay(over,'sig-boss-raid',t0+i*1000,`over-${i}`);
 assert.equal(lessonMapLine(over,t0,t0+60000),`활동 발자국을 한 바퀴 다 돌았어요! 새 발자국 2/${MAP_TILES}칸`);
});

test('끝 화면: 발자국은 한 줄로만 알리고(크게 뜨는 장면·저절로 바뀌는 타이머가 없다), 나머지는 더보기에 접는다',()=>{
 const page=read('src/presentation/TodayLesson.tsx'),css=read('src/presentation/TodayLesson.css');
 const end=page.slice(page.indexOf('function TodaySummary')),front=end.slice(0,end.indexOf('data-summary-more'));
 assert.match(front,/data-map-line>🗺️ \{mapLine\} <Link to="\/class-progress\?tab=map">/);
 assert.doesNotMatch(end,/setTimeout/);assert.doesNotMatch(css,/today-map-moment|@keyframes today-map/);
 // 앞에는 반응 한 번·새 수업 짜기·처음으로만, 활동마다 반응·이어 하기 QR·단계 결과는 더보기 안에.
 assert.match(front,/<LessonVote targets=\{targets\}\/>/);assert.match(front,/>새 수업 짜기<\/button>/);assert.match(front,/to="\/">처음으로<\/Link>/);
 assert.doesNotMatch(front,/<ClassFeedbackSlot|<FollowUpQr|<StageList/);
 for(const inside of ['<ClassFeedbackSlot','<FollowUpQr','<StageList','run.plan.reflection'])assert.ok(end.includes(inside),inside);
});

test('오늘 수업 막대: 단계마다 점 하나(●●○○), 지금 단계를 강조하고 이름은 막대가 읽어 준다',()=>{
 const bar=read('src/presentation/components/TodayLessonBar.tsx'),css=read('src/presentation/components/TodayLessonBar.css');
 assert.match(bar,/className="today-bar-dots" aria-hidden="true">\{run\.plan\.stages\.map\(/);
 assert.match(bar,/data-state=\{i<run\.index\?'done':i===run\.index\?'now':'next'\}/);
 assert.match(bar,/\{i<=run\.index\?'●':'○'\}/);
 // 두 모드(지금 단계 화면, 다른 화면) 모두에 점이 있다.
 assert.equal((bar.match(/\{dots\}/g)||[]).length,2);
 assert.match(bar,/const label=`오늘 수업 \$\{run\.index\+1\}\/\$\{total\} · \$\{STAGE_LABEL\[stage\.kind\]\}/);
 assert.match(css,/\.today-bar-dots i\[data-state="now"\]/);
});

test('반 전체 진행: TV 모드 단추, 줄어드는 남은 시간 막대, 왼쪽 위 그만두기, 주 버튼 하나',()=>{
 const src=read('src/presentation/components/minigames/common/PhonePlayClass.tsx'),css=read('src/presentation/components/minigames/common/PhonePlay.css');
 assert.match(src,/<TvModeButton className="pc-tv"\/>/);
 assert.match(src,/className="pc-timebar" data-state=\{barState\}[^>]*role="progressbar"[^>]*aria-valuetext=\{`\$\{left\}초 남음`\}/);
 assert.match(src,/const barState=phase==='active'\?\(left<=10\?'urgent':left<=20\?'soon':'ok'\):'brief'/);
 // 그만두기는 머리글(왼쪽 위)에 하나만 있고, 아래쪽 긴 닫기 단추는 없다.
 assert.match(src,/<header className="pc-head">[\s\S]{0,200}className="pc-leave" aria-label="닫기 · 반 전체 진행 그만두기"/);
 assert.doesNotMatch(src,/className="pp-exit"/);
 // 멈춘 동안에는 '이어서 하기'만 주 버튼이다. 선생님이 진행하면 다음 과제 단추는 늘 조용한 단추다(시간이 되면 저절로 넘어간다).
 assert.match(src,/<button className=\{paused\|\|teacher\?'pc-pause':'pp-primary'\} onClick=\{\(\)=>\{setElapsed\(duration\);\}\}/);
 assert.match(css,/\.pc-timebar\[data-state=urgent\] i\{background:#dc2626\}/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.phone-class \.pc-timebar i\{transition:none\}\}/);
 assert.match(css,/html\[data-tv-mode="on"\] \.phone-class \.pc-head \.pp-eyebrow/);
 assert.match(css,/html\[data-tv-mode="on"\] \.phone-class:not\(\[data-board\]\) \.pc-cue\{font-size:clamp\(40px,9vw,150px\)/);
});

test('놀이 화면 틀: TV 모드에서 위쪽 도구 막대를 숨기고, 결과 화면은 결과 → 반응 → 그 밖 순서다',()=>{
 const page=read('src/presentation/GamePlayPage.tsx'),css=read('src/presentation/GamePlayPage.css');
 assert.match(page,/<TvModeButton className="game-toolbar-tv"\/>/);
 assert.match(page,/\}, \[hasStarted, tvMode\]\);/);
 assert.match(css,/html\[data-tv-mode="on"\] \.game-tools-layout:has\(\.has-game-toolbar\) \.game-utilities-bar\{display:none\}/);
 assert.match(css,/html\[data-tv-mode="on"\] \.game-tools-layout:has\(\.has-game-toolbar\)\{--game-utility-height:0px\}/);
 // round 177: 선생님 카드는 마쳤어요 → 반응 → 한 번 더·활동 목록으로 → 더보기(점수·힘든 정도·그 밖) 순서다.
 const slot=page.indexOf('<ClassFeedbackSlot gameId={gameType} playId={sessionPlayId} showMap={false}/>'),again=page.indexOf("{teacherView?'🔁 한 번 더'"),fold=page.indexOf('<ResultFold on={teacherView}>');
 assert.ok(slot>page.indexOf("'활동을 마쳤어요!'}"),'반응 칸은 마쳤어요 뒤');
 assert.ok(slot<again&&again<fold,'반응 → 두 단추 → 더보기');
 assert.ok(fold<page.indexOf('오늘의 활동은 얼마나 힘들었나요?'),'힘든 정도는 더보기 안');
 assert.ok(slot<page.indexOf('오늘의 활동은 얼마나 힘들었나요?'),'반응 칸은 힘든 정도 앞');
 assert.equal((page.match(/<ClassFeedbackSlot /g)||[]).length,1);
});

test('오늘 수업 막대가 있으면 반 전체 진행 화면과 결과 덮개를 막대 높이만큼 내리고, 활동을 마치기 전 막대의 다음 ▶은 보조 모양이다',()=>{
 const pp=read('src/presentation/components/minigames/common/PhonePlay.css'),gp=read('src/presentation/GamePlayPage.css');
 const bar=read('src/presentation/components/TodayLessonBar.tsx'),barCss=read('src/presentation/components/TodayLessonBar.css');
 assert.match(pp,/body:has\(\.today-bar\) \.phone-play\.phone-class\{top:var\(--today-bar-h,48px\)\}/);
 assert.match(gp,/body:has\(\.today-bar\) \.game-result-overlay\{top:var\(--today-bar-h,48px\)\}/);
 // round 177: 활동을 마치기 전에는 언제나 낮춘다(가장 눈에 띄는 것은 활동 화면의 '▶ 시작'). 끝 화면이 스스로 '다음 ▶'을 보여 주면 막대에는 없다.
 assert.match(bar,/const quiet=phase!=='result'&&phase!=='recorded';/);
 assert.match(bar,/\{!mine\?\.ownsNext&&<button ref=\{nextRef\}/);
 assert.match(bar,/data-quiet=\{quiet\|\|undefined\}/);
 assert.match(barCss,/\.today-bar\[data-quiet\] \.today-bar-next\{background:transparent/);
});

test('반 전체 진행: 시간 막대 색은 대표 게임과 같은 초록→주황→빨강, TV 모드 넓은 화면에서 규칙 글씨도 커진다',()=>{
 const css=read('src/presentation/components/minigames/common/PhonePlay.css');
 assert.match(css,/\.phone-class \.pc-timebar i\{[^}]*background:#16a34a/);
 assert.doesNotMatch(css,/\.pc-timebar\[data-state=brief\] i\{background:#64748b\}/);
 assert.match(css,/@media \(min-width:961px\)\{\s*html\[data-tv-mode="on"\] \.phone-class \.pc-rule\{font-size:clamp\(26px/);
});

test('결과 카드 안 반응 칸은 카드 색 체계를 따른다(회색 덮개처럼 보이지 않게)',()=>{
 const gp=read('src/presentation/GamePlayPage.css');
 assert.match(gp,/\.game-result-card \.class-feedback\[data-tone=dark\]\{background:var\(--forest-tint/);
});
