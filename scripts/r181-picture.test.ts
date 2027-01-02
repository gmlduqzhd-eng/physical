/**
 * round 181: 시작 화면의 자리 그림과, 진행 화면에 맞춘 규칙 글.
 * 대상은 대표 게임 · 처음 화면 그림 카드 · 오늘 수업의 준비·정리운동 후보 · 지난 판정에서 어긋난다고 한 세 활동이다.
 * 그림은 실제로 그려 보고(Node에서 HTML로), 고친 규칙 글은 진행 화면이 실제로 내는 신호와 나란히 놓고 본다.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {START_FRAMES,START_FRAME_ALT,START_LINE_MAX,START_PICTURES,START_PICTURE_ELSEWHERE,startPicture,usesLayoutPicture} from '../src/domain/startPictures';
import {HOME_CARDS} from '../src/domain/homeCards';
import {COOLDOWN_IDS,WARMUP_IDS} from '../src/domain/todayLesson';
import {READY_SIGNATURE_IDS} from '../src/domain/signatureGames';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {PHONE_PLAY_BY_ID} from '../src/domain/phonePlayCatalog';
import {classRoundView} from '../src/domain/phoneClassMode';
import {phoneRoundSpeech,phoneRuleSpeech} from '../src/domain/phonePlaySpeech';
import {layoutFor} from '../src/domain/layoutDiagrams';
import {activityDetail} from '../src/presentation/activityDetail';

const read=(p:string)=>readFileSync(resolve(import.meta.dirname,'..',p),'utf8');
/** 지난 판정이 규칙과 화면이 어긋난다고 한 세 활동. */
const FLAGGED=['phone-play-010','phone-play-031','phone-play-036'];
// round 182: 새로 만든 놀이는 처음부터 자리 그림을 둔다.
const NEW_PLAYS=['low-story-invent','low-habit-wrong','low-animal-bear'];
const TARGETS=[...new Set([...READY_SIGNATURE_IDS,...HOME_CARDS.map(c=>c.id),...WARMUP_IDS,...COOLDOWN_IDS,...FLAGGED,...NEW_PLAYS])];
const phone=(id:string)=>PHONE_PLAY_BY_ID.get(id)!;
/** 반 전체 화면이 세 과제 동안 실제로 내는 것(서서 할 때). */
const rounds=(id:string)=>[0,1,2].map(round=>classRoundView(phone(id),round,'기본 방법',false,3));
/** 이 활동을 설명하는 글 모두: 한 줄 소개, 규칙, 세 줄 규칙, 과제 이름, 신호 아래 한 줄, 읽어 주는 말. */
const words=(id:string)=>{const p=phone(id);return [p.goal,...p.rules,...p.rule3,...p.rounds,...rounds(id).flatMap(v=>v.rules),phoneRuleSpeech(p),phoneRuleSpeech(p,{all:true}),...p.rounds.map(phoneRoundSpeech)].join(' | ');};

test('대상 활동은 모두 실제로 있고, 자리 그림이 정해져 있다',()=>{
 assert.ok(TARGETS.length>=24,`대상 ${TARGETS.length}개`);
 for(const id of TARGETS){
  assert.ok(AVAILABLE_GAMES.some(g=>g.type===id),`${id}: 없는 활동`);
  assert.ok(!!startPicture(id)!==usesLayoutPicture(id),`${id}: 자리 그림이 없거나 둘 다 있다`);
 }
 // 대상이 아닌 활동을 슬쩍 늘리지 않는다(다 하지 않는다고 정했다).
 for(const id of [...Object.keys(START_PICTURES),...Object.keys(START_PICTURE_ELSEWHERE)])assert.ok(TARGETS.includes(id),`${id}: 대상이 아니다`);
 // 다른 그림을 쓰는 활동은 그 그림이 정말 있어야 한다.
 for(const id of Object.keys(START_PICTURE_ELSEWHERE))assert.ok(layoutFor(id),`${id}: 배치 그림이 없다`);
});

test('그림 틀은 일곱 가지 안이고, 한 줄 글은 짧은 해요체다',()=>{
 assert.ok(START_FRAMES.length<=7,START_FRAMES.join());
 for(const [id,p] of Object.entries(START_PICTURES)){
  assert.ok(START_FRAMES.includes(p.frame),`${id}: ${p.frame}`);
  assert.ok(p.line.length<=START_LINE_MAX,`${id}: ${p.line.length}자 · ${p.line}`);
  assert.match(p.line,/^[가-힣][가-힣TV ,.!]*요[.!]$/,`${id}: ${p.line}`);
  assert.ok(p.line.split(/[.!]/).filter(Boolean).length<=2,`${id}: 두 문장까지`);
  assert.doesNotMatch(p.line,/사고가 준다|운동량|체력이 는다|심의|성취기준|연구가 증명|탈락|눈을 감/,id);
 }
 for(const frame of START_FRAMES)assert.match(START_FRAME_ALT[frame],/어린이/,frame);
});

test('그림은 틀마다 어린이 네댓 명(많아야 여섯)과 TV를 그리고, 설명이 붙고, 글자와 색 이름 없이 그린다',async()=>{
 const {StartPicture}=await import('../src/presentation/components/StartPicture');
 const byFrame=new Map(Object.entries(START_PICTURES).map(([id,p])=>[p.frame,id]));
 assert.deepEqual([...byFrame.keys()].sort(),[...START_FRAMES].sort(),'쓰지 않는 틀이 없다');
 for(const [frame,id] of byFrame){
  const html=await renderHtml(createElement(StartPicture,{id}));
  assert.match(html,new RegExp(`data-start-picture="${frame}"`));
  assert.match(html,new RegExp(`<svg[^>]*role="img"[^>]*aria-label="자리 그림: ${START_FRAME_ALT[frame]}"`));
  const kids=html.match(/class="sp-kid"/g)?.length??0;assert.ok(kids>=4&&kids<=6,`${frame}: 어린이 ${kids}명`);
  assert.equal(html.match(/class="sp-tv"/g)?.length,1,frame);
  // 그림 안에는 글자가 없다(반 전체 화면의 '먼저 정해요' 한 줄이 그림 때문에 달라지지 않는다). 색은 글자색 하나다.
  assert.doesNotMatch(html,/<text|fill="#|stroke="#|style=/,frame);
  assert.equal(textOf(html),START_PICTURES[id].line,frame);
  assert.equal(textOf(await renderHtml(createElement(StartPicture,{id,line:false}))),'',frame);
 }
 assert.equal(await renderHtml(createElement(StartPicture,{id:'phone-play-001'})),'','대상이 아니면 아무것도 그리지 않는다');
 const css=read('src/presentation/components/StartPicture.css');
 assert.doesNotMatch(css.replace(/\/\*[^]*?\*\//g,''),/#[0-9a-f]{3,8}\b|rgb\(/i,'색을 따로 정하지 않는다');
 assert.match(css,/@media \(max-height:520px\)\{\.start-picture svg\{display:none\}\}/,'눕힌 휴대폰에서는 한 줄만 남긴다');
});

test('시작 화면마다 그림이 한 번씩 들어가 있다',async()=>{
 const C='src/presentation/components/';
 assert.match(read(C+'minigames/signature/SignaturePlay.tsx'),/\{teacher&&<StartPicture id=\{game\.id\}\/>\}\n\s*<StartRules className="fun-rule-card" rules=\{game\.rules\}\/>/);
 assert.match(read('src/presentation/GamePlayPage.tsx'),/game-prepare-target[^\n]*\{teacherView&&<StartPicture id=\{gameType\|\|''\}\/>\}/);
 assert.match(read(C+'low/LowPlay.tsx'),/low-safe">\{!seated&&<StartPicture id=\{play\.id\} line=\{false\}\/>\}/);
 assert.match(read('src/presentation/ClassScreenPage.tsx'),/usesLayoutPicture\(game\.type\)&&<LayoutDiagram spec=\{layoutFor\(game\.type\)\}\/>/);
 // 반 전체 신호 놀이와 스트레칭은 선생님 화면을 실제로 그려 본다.
 const {PhonePlayClass}=await import('../src/presentation/components/minigames/common/PhonePlayClass');
 const {StretchTimer}=await import('../src/presentation/components/minigames/StretchTimer');
 const {ThemeProvider}=await import('../src/application/ThemeContext');
 const nothing=()=>{},base={groupId:'g',enqueueAction:nothing,onExit:nothing},klass={taskSeconds:45,seated:false,level:'기본 방법',sound:false,pace:1,onLeave:nothing,enqueueAction:nothing,teacher:true};
 for(const id of Object.keys(START_PICTURES).filter(id=>id.startsWith('phone-play-'))){
  const html=await renderHtml(createElement(ThemeProvider,null,createElement(PhonePlayClass as never,{...klass,play:phone(id)} as never)),`/play/${id}`);
  const line=html.match(/<p class="pc-setup pc-decide"[^>]*>(.*?)<\/p>/)?.[1]??'',p=phone(id);
  assert.match(line,new RegExp(`^<span class="start-picture[^"]*" data-start-picture="${START_PICTURES[id].frame}">`),id);
  assert.equal(textOf(line),p.setup?`먼저 정해요 · ${p.setup}`:START_PICTURES[id].line,id);
  // 그림과 맞지 않는 옛 안내(번호 정하기)는 같이 나오지 않는다.
  if(!p.setup&&id!=='phone-play-097')assert.doesNotMatch(textOf(html),/번호를 정해요/,id);
  // 앉아서 할 때와 학생 화면에는 그림을 두지 않는다(서는 자리 그림이라 맞지 않는다).
  for(const other of [{seated:true},{teacher:false}])assert.doesNotMatch(await renderHtml(createElement(ThemeProvider,null,createElement(PhonePlayClass as never,{...klass,...other,play:p} as never)),`/play/${id}`),/data-start-picture/,id);
 }
 const stretch=await renderHtml(createElement(ThemeProvider,null,createElement(StretchTimer as never,base as never)),'/play/stretch');
 // 그림은 선생님 화면에서만 ▶ 시작 바로 위에 둔다(선생님 화면인지는 주소로 알아서, 여기서는 글로 확인한다).
 assert.match(read(C+'minigames/StretchTimer.tsx'),/\{isTeacherRun\(\)&&<StartPicture id="stretch" line=\{false\}\/>\}\n\s*<StartRules [^\n]*\n\s*<button[^\n]*stretch-start[^\n]*data-step-next>▶ 시작<\/button>/);
 // 시작 단추 글은 다른 활동과 같다.
 assert.equal(textOf(stretch.match(/<button[^>]*stretch-start[^>]*>(.*?)<\/button>/)?.[1]??''),'▶ 시작');
});

test('얼음 자세 이어받기: 화면이 모두에게 같은 신호를 주므로, 글도 한 명씩 한다고 하지 않는다',()=>{
 const id='phone-play-010',said=words(id);
 assert.doesNotMatch(said,/한 명씩|한 명이|한 친구가|한 사람씩|다음 친구|다음 사람|첫 친구|앞 친구|한 번씩|순서대로|차례/,said);
 // 화면이 실제로 내는 신호: 세 과제 모두 '얼음'과 '옆 친구 자세 따라 하기'가 반 전체에게 나온다.
 for(const v of rounds(id)){assert.ok(v.cues.some(c=>/얼음/.test(c)),v.cues.join());assert.ok(v.cues.includes('옆 친구 자세 따라 하기'),v.cues.join());assert.doesNotMatch(v.cues.join(' '),/\d번|앞줄|뒷줄/);}
 const p=phone(id);
 assert.match(p.rule3[0],/모두 함께/);assert.match(p.rule3[1],/옆 친구 자세를 따라/);assert.match(p.goal,/옆 친구/);
 assert.match(p.rounds[2],/처음 자세/);assert.match(rounds(id)[2].cues.join(' '),/처음 자세로 돌아오기/);
 // 활동 설명(자세히 보기)의 방법 글도 같은 데이터에서 나온다.
 assert.doesNotMatch(JSON.stringify(activityDetail(AVAILABLE_GAMES.find(g=>g.type===id)!)),/한 명이|다음 사람|첫 친구/);
 assert.equal(START_PICTURES[id].frame,'spread');
});

test('신체 합주: 첫 과제는 모두 함께, 둘째 과제부터 줄마다 더한다고 글과 화면이 같이 말한다',()=>{
 const id='phone-play-031',p=phone(id),[first,second,third]=rounds(id);
 assert.ok(first.cues.every(c=>!/줄/.test(c)),first.cues.join());assert.match(first.cues.join(' '),/모두 손뼉/);
 assert.match(p.rounds[0],/손뼉과 걸음/);assert.doesNotMatch(p.rounds[0],/각자|골라/);
 assert.doesNotMatch(first.rules.join(' '),/내 동작을 더해요/,'첫 과제 아래 한 줄');assert.match(first.rules.join(' '),/모두 같은 박자/);
 assert.match(second.cues.join(' '),/앞줄.*가운데 줄.*뒷줄/);assert.match(second.rules.join(' '),/내 동작을 더해요/);
 assert.match(third.cues.join(' '),/쉬어요/);assert.match(third.rules.join(' '),/쉬는 차례/);
 assert.match(p.rule3[0],/^먼저 모두 함께/);assert.match(p.rule3[1],/^그다음 차례로/);assert.match(p.rules[0],/^먼저 모두 함께/);
 assert.equal(START_PICTURES[id].frame,'line');assert.match(START_PICTURES[id].line,/세 줄/);
});

test('말 없는 지휘자: 반 전체로 할 때 화면이 지휘자라는 말이 시작 화면에 있고, 지휘자를 바꾼다고 하지 않는다',()=>{
 const id='phone-play-036',p=phone(id);
 assert.match(p.rule3[1],/반 전체로 할 때는 화면\(선생님\)이 지휘자예요/);assert.match(p.setup??'',/반 전체로 할 때는 선생님이 지휘자예요/);
 assert.doesNotMatch(p.rule3.join(' '),/지휘자를 바꿔 3번/);assert.match(p.rule3[2],/모둠끼리 할 때만 지휘자를 바꿔요/);
 assert.doesNotMatch(p.rounds.join(' '),/바뀌어도/);assert.match(p.rounds[2],/점점 크게/);
 const [,,third]=rounds(id);assert.match(third.cues.join(' '),/점점 크게!.*점점 작게!/);
 for(const v of rounds(id))assert.doesNotMatch([v.brief,...v.cues,...v.rules].join(' '),/지휘자를 바꿔|새 지휘자/);
});

test('손 물결 이어 주기: 반 전체 화면은 줄에서 줄로 전하므로, 글도 앞 친구가 아니라 앞 차례라고 한다',()=>{
 const id='phone-play-099',p=phone(id);
 assert.doesNotMatch([...p.rule3,...rounds(id).flatMap(v=>v.rules),phoneRuleSpeech(p)].join(' '),/앞 친구|내가 시작/);
 assert.match(rounds(id).map(v=>v.cues.join(' ')).join(' '),/앞줄부터.*뒷줄부터.*가운데부터/);
 assert.equal(START_PICTURES[id].frame,'line');
});

test('자리 그림은 진행 화면이 실제로 시키는 모양과 맞는다',()=>{
 // 모두 함께 하는 신호 놀이: 번호·줄·차례를 부르지 않는다 → 흩어져 서기.
 for(const id of ['phone-play-056','phone-play-020','phone-play-093','phone-play-094']){
  assert.equal(START_PICTURES[id].frame,'spread',id);assert.equal(phone(id).players,'혼자',id);
  for(const v of rounds(id))assert.doesNotMatch(v.cues.join(' '),/\d번|앞줄|뒷줄|차례/,id);
 }
 // 줄을 쓰는 놀이: 화면이 줄이나 앞·뒤를 부른다.
 for(const id of ['phone-play-031','phone-play-099'])assert.match(rounds(id).map(v=>v.cues.join(' ')).join(' '),/앞줄/,id);
 assert.equal(phone('phone-play-066').secret?.kind,'relay');assert.equal(START_PICTURES['phone-play-066'].frame,'line');
 // 걸어 다니는 놀이와 출발선 놀이.
 assert.match(rounds('phone-play-104').map(v=>v.cues.join(' ')).join(' '),/걸어|만나|가위바위보/);assert.equal(START_PICTURES['phone-play-104'].frame,'walk');
 assert.match(rounds('phone-play-102').map(v=>v.cues.join(' ')).join(' '),/걸음/);assert.match(phone('phone-play-102').setup??'',/여우는 앞에서/);assert.equal(START_PICTURES['phone-play-102'].frame,'startLine');
 // 대표 게임: 짝 놀이만 마주 보고, 팀·모둠 놀이는 모여서 TV를 본다.
 assert.equal(START_PICTURES['sig-mirror-pair'].frame,'pairs');
 for(const id of ['sig-move-bingo','sig-boss-raid','sig-memory-relay','sig-stage-show'])assert.equal(START_PICTURES[id].frame,'teams',id);
 for(const id of ['sig-surprise-freeze','sig-signal-captain'])assert.equal(START_PICTURES[id].frame,'spread',id);
});
