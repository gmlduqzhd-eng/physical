import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {screenNameFor,shortScreenName} from '../src/domain/glossary';

const read=(p:string)=>readFileSync(p,'utf8');

test('좁은 휴대폰 머리글의 짧은 이름은 짧고, 늘 원래 이름의 한 부분이다',()=>{
 for(const [full,short] of [['저학년 놀이터','놀이터'],['저학년 놀이터로','놀이터로'],['활동 고르기','활동'],['종목 고르기','종목'],['혼자 해보기','혼자'],['활동 목록으로','목록으로'],['활동 탐색으로 돌아가기','탐색으로'],['목록으로 돌아가기','목록으로'],['코스로 돌아가기','코스로'],['우리 모둠으로','모둠으로'],['플라잉디스크 수업','수업'],['모둠 폰 수업','모둠 폰'],['공용 화면 수업','공용 화면'],['수업 도장 지도','도장 지도']])assert.equal(shortScreenName(full),short,full);
 // 이미 짧은 이름은 그대로 둔다.
 for(const name of ['처음으로','이용 안내','오늘 수업','안전 교실','수업 도구'])assert.equal(shortScreenName(name),name);
 for(const path of ['/hub','/hub/low','/tools','/teacher','/teacher-ai','/lessons','/manual','/remote','/kiosk']){
  const full=screenNameFor(path)!,short=shortScreenName(full);
  assert.ok(short.length>0&&short.length<=5&&full.includes(short),`${full} → ${short}`);
 }
});

test('뒤로 가기: 보이는 이름만 줄이고 화면 읽기에는 전체 이름이 남는다',()=>{
 const label=read('src/presentation/components/BackLabel.tsx');
 assert.match(label,/className="back-label-full">\{name\}<\/span><span className="back-label-short" aria-hidden="true">\{short\}/);
 for(const file of ['FlowShell','LessonShell','TeacherStudioEntry','PrivacyPage','ScoreBoard','AdminControlPanel','GamePlayPage'])assert.match(read(`src/presentation/${file}.tsx`),/<BackLabel name=/,file);
 const css=read('src/presentation/components/HeaderToolbar.css');
 // display:none으로 숨기면 전체 이름이 낭독되지 않는다.
 assert.match(css,/\.back-label-full \{ position:absolute;[^}]*clip-path:inset\(50%\)/);
 assert.doesNotMatch(css,/\.back-label-full \{[^}]*display:none/);
});

test('빠른 선택: 글씨를 키우거나 아주 좁은 화면에서는 칸 수가 줄어 낱말이 끊기지 않는다',()=>{
 const css=read('src/presentation/components/QuickPicks.css');
 assert.match(css,/html:is\(\[data-text-scale="large"\],\[data-text-scale="xlarge"\]\) [^{]*\.quick-picks\{grid-template-columns:repeat\(auto-fit,/);
 assert.match(css,/@media\(max-width:340px\)\{[^{]*\.quick-picks\{grid-template-columns:repeat\(3,/);
});

test('놀이·과제가 바뀌면 화면을 맨 위로 맞춰 새 신호가 막대 뒤에 숨지 않는다',()=>{
 assert.match(read('src/presentation/components/low/LowPlay.tsx'),/if\(phase==='watch'\|\|phase==='do'\)window\.scrollTo\(0,0\);\},\[phase,index\]\)/);
 assert.match(read('src/presentation/components/minigames/common/PhonePlayClass.tsx'),/root\?\.scrollTo\(0,0\);[^\n]*\},\[phase,round\]\)/);
});

test('눕힌 휴대폰 배치는 높이 499px 이하에서만: TV와 세워 든 휴대폰은 그대로다',()=>{
 const page=read('src/presentation/GamePlayPage.css');
 assert.ok(page.includes('@media (max-height:499px) and (min-width:600px){\n .game-tools-layout:has(.has-game-toolbar)'));
 assert.match(page,/--game-utility-height:0px/);
 assert.match(read('src/presentation/GamePlayPage.tsx'),/setProperty\('--game-utility-width'/);
 for(const [file,css] of [['LowPlay','src/presentation/components/low/LowPlay.css'],['PhonePlay','src/presentation/components/minigames/common/PhonePlay.css'],['MovementQuest','src/presentation/components/minigames/common/MovementQuest.css']])
  assert.match(read(css),/@media ?\((?:max-height:499px\) and \(min-width:600px|min-width:600px\) and \(max-height:499px)\)/,file);
});

test('글씨 크기: 읽는 화면만 키우고, 큰 신호가 나오는 진행 화면은 뺀다',()=>{
 const css=read('src/presentation/components/DisplayButtons.css');
 assert.match(css,/\[data-text-scale="large"\]\{--play-zoom:1\.125\}/);
 assert.match(css,/\[data-text-scale="xlarge"\]\{--play-zoom:1\.25\}/);
 const rule=css.split('\n').find(line=>line.includes('{zoom:var(--play-zoom)}'));
 assert.ok(rule);
 for(const reading of ['.game-prepare-inner','.game-result-card','.phone-class .pc-record','.gameplay-content:not(:has('])assert.ok(rule.includes(reading),reading);
 for(const running of ['.phone-class','.fun-arena','[data-focus]','[data-low-step]','.expression-now'])assert.ok(rule.split(':not(:has(')[1].includes(running),running);
});

test("눕힌 휴대폰: 이어 하기 칸이 있으면 시작 단추를 아래에 붙이지 않는다(덮어서 남은 판이 지워졌다)",()=>{
 const css=read('src/presentation/components/minigames/common/MovementQuest.css');
 for(const line of css.split('\n').filter(l=>l.includes('.mq-start-row')&&l.includes('position:sticky')))assert.ok(line.includes('.movement-quest:not(:has([data-play-resume]))'),line);
});

test('TV 모드의 시작 화면은 세로가 짧은 화면에서 한 번 더 키우지 않는다',()=>{
 assert.match(read('src/presentation/components/DisplayButtons.css'),/@media\(max-height:760px\)\{html\[data-tv-mode="on"\] [^{]*\.phone-play\[data-phase="intro"\][^{]*\{--play-zoom:1\}\}/);
});
