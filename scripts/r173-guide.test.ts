import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement,type ReactElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {AVAILABLE_GAMES,GAMES} from '../src/domain/gamesData';
import {SOLO_ACTIVITIES} from '../src/domain/activityShelves';
import {MAIN_KIND,mainCandidates} from '../src/domain/todayMains';
import {DEFAULT_TODAY,TODAY_SPACES,planGear,buildTodayPlan,plannedLessonPath} from '../src/domain/todayLesson';
import {matchesActivitySearch,similarSuggestions} from '../src/domain/activitySearch';
import {matchShortcuts} from '../src/domain/featureShortcuts';
import {GRADE_OPTIONS,fitsGrade,splitGradeQuery} from '../src/domain/gradeQuery';

// 머리글의 '앱 설치' 단추가 그릴 때 읽는 브라우저 기능이다. Node에는 없어 '아니요'라고 답하게 둔다.
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});

const [LOW,MID,HIGH]=GRADE_OPTIONS;
const ids=(q:string,pool:readonly (typeof AVAILABLE_GAMES)[number][]=AVAILABLE_GAMES)=>pool.filter(g=>matchesActivitySearch(g,q)).map(g=>g.type);
const byGrade=(grade:string,pool:readonly (typeof AVAILABLE_GAMES)[number][]=AVAILABLE_GAMES)=>pool.filter(g=>fitsGrade(g,grade)).map(g=>g.type);
const hub=async(path:string,solo=false)=>{const {ActivityPicker}=await import('../src/presentation/ActivityLibrary');return renderHtml(createElement(ActivityPicker,{solo}),path);};
const guide=async(path:string)=>{const {TeacherQuickGuide}=await import('../src/presentation/components/TeacherQuickGuide');return textOf(await renderHtml(createElement(TeacherQuickGuide),path));};
/** 화면 틀(머리글의 음악 설정)까지 함께 그려야 하는 페이지용. */
const page=async(element:ReactElement,path:string)=>{const {BackgroundMusicProvider}=await import('../src/application/BackgroundMusicContext');return renderHtml(createElement(BackgroundMusicProvider,null,element),path);};
/** 세 단계(목록)만. 아래 덧붙인 한 줄은 뺀다. */
const steps=async(kind:'lesson'|'game')=>{const {TeacherQuickGuideBody}=await import('../src/presentation/components/TeacherQuickGuide');const html=await renderHtml(createElement(TeacherQuickGuideBody,{kind}));return {html,list:html.match(/<li[^]*?<\/li>/g)!.map(textOf),more:textOf(html.slice(html.indexOf('</ol>')))};};

// ── 1분 안내 ──────────────────────────────────────────

test('1분 안내의 세 단계는 어느 수업에서나 맞는 말이다: 리모컨과 +1은 단계에 적지 않는다',async()=>{
 const {list,more,html}=await steps('lesson');
 assert.equal(list.length,3);assert.equal(html.match(/<svg/g)?.length,3);
 assert.match(list[0],/TV에 띄워요/);
 assert.match(list[1],/▶ 수업 시작을 눌러요/);
 for(const word of ['규칙','시작','기록'])assert.ok(list[1].includes(word),word);
 assert.match(list[2],/맨 위/);assert.match(list[2],/‘다음 ▶’/);assert.doesNotMatch(list[2],/건너뛰기|했어요 ·/);
 for(const s of list)assert.doesNotMatch(s,/리모컨|QR|허용|\+1|Space|본게임/,s);
 assert.match(more,/대표 게임을 시작하면 ‘휴대폰 리모컨’/);assert.match(more,/싶을 때만/);
});

test('안내가 말하는 막대 버튼은 실제 막대에 있는 이름이다',async()=>{
 const {readFileSync}=await import('node:fs');
 const bar=readFileSync('src/presentation/components/TodayLessonBar.tsx','utf8'),today=readFileSync('src/presentation/TodayLesson.tsx','utf8');
 const [, , third]=(await steps('lesson')).list;
 // round 177: 넘어가는 단추는 '다음 ▶' 하나다. 안내도 그 이름만 부른다.
 const names=[...third.matchAll(/‘([^’]+)’/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(names)],['다음 ▶']);
 assert.match(bar,/data-lesson-next="bar">다음 ▶<\/button>/);
 // round 176: 시작 버튼 이름은 '▶ 수업 시작'이다. 안내의 2단계 제목이 그 이름을 그대로 부른다.
 assert.ok(today.includes('>▶ 수업 시작</button>'));assert.match((await steps('lesson')).list[1],/▶ 수업 시작을 눌러요/);
});

test('안내 창은 어디에서 열어도 오늘 수업 순서를, 대표 게임의 리모컨과 +1은 안내 화면이 알려 준다',async()=>{
 // round 176: 창은 '오늘 수업'에서 눌렀을 때만 뜨므로 대표 게임 화면용 말을 따로 고르지 않는다. 그 말은 /guide의 '대표 게임은 이렇게 해요'에 있다.
 for(const path of ['/today','/today?guide=1','/play/sig-boss-raid']){const text=await guide(path);assert.match(text,/▶ 수업 시작을 눌러요/,path);assert.doesNotMatch(text,/본게임 시작|\+1/,path);}
 const {TeacherGuidePage}=await import('../src/presentation/TeacherGuidePage');
 const about=await page(createElement(TeacherGuidePage),'/guide'),game=textOf(about.slice(about.indexOf('data-guide="game"'),about.indexOf('data-guide-moments')));
 assert.match(game,/‘본게임 시작’/);assert.match(game,/\+1 ?이 보이면/);assert.match(game,/휴대폰 리모컨/);assert.match(game,/안 써도 괜찮아요/);
 assert.equal((await steps('game')).list.length,3);
});

test('안내 페이지·이용 안내·인쇄물도 같은 말을 쓴다',async()=>{
 const {TeacherGuidePage}=await import('../src/presentation/TeacherGuidePage');
 const {SignatureCardsPrint}=await import('../src/presentation/SignatureCardsPrint');
 const about=await page(createElement(TeacherGuidePage),'/guide'),print=await page(createElement(SignatureCardsPrint),'/print/signature-cards');
 assert.doesNotMatch(textOf(about),/휴대폰으로 진행해요/);
 assert.ok(about.indexOf('data-guide="lesson"')>0&&about.indexOf('data-guide="lesson"')<about.indexOf('data-guide="game"'));
 assert.match(textOf(about),/대표 게임은 이렇게 해요/);
 // 리모컨 버튼은 ▶ 시작을 누른 뒤에만 보인다.
 assert.match(textOf(print),/대표 게임을 시작하고 오른쪽 위 📱 휴대폰 리모컨/);
 assert.ok(print.includes('data-guide="game"')&&!print.includes('data-guide="lesson"'));
 const {readFileSync}=await import('node:fs');
 assert.doesNotMatch(readFileSync('src/presentation/Manual.tsx','utf8'),/휴대폰 리모컨 연결 → 시작·다음·점수/);
});

// ── 수업 준비 ──────────────────────────────────────────

test('오늘 수업은 준비물이 없다고 잘라 말하지 않고 시작하기 전에 챙길 것을 알려 주며, 준비물 단추는 ‘바꾸기’에 하나만 있다',async()=>{
 // round 176: 수업 방식 고르기(/start-lesson)가 미리 알려 주던 것(챙길 것, 준비물 없는 수업으로 바꾸는 길)을 오늘 수업의 계획 화면이 맡는다.
 const {TodayLesson}=await import('../src/presentation/TodayLesson');
 const setup=async(grade:typeof MID,space:typeof TODAY_SPACES[number],mainId?:string)=>{
  const settings={...DEFAULT_TODAY,grade:grade as typeof DEFAULT_TODAY.grade,space,...(mainId?{mainId}:{})},html=await page(createElement(TodayLesson),plannedLessonPath({no:1,settings,seed:7}));
  const fold=html.indexOf('data-today-change'),start=html.indexOf('▶ 수업 시작');assert.ok(html.includes('data-planned-lesson="1"'),`${grade} ${space} ${mainId}`);assert.ok(start>0&&fold>start,'접은 칸은 시작 버튼 아래');
  return {front:textOf(html.slice(0,fold)),fold:textOf(html.slice(fold)),switches:html.match(/data-gear-switch="[^"]+"/g)??[],settings};
 };
 let tools=0;
 for(const grade of [MID,HIGH])for(const space of TODAY_SPACES)for(const main of mainCandidates(grade,space)){
  const s=await setup(grade,space,main.id),where=`${grade} ${space} ${main.name}`;
  if(main.kind==='tool'){
   tools++;for(const item of main.gear)assert.ok(s.front.includes(textOf(item)),`${where}: ${item}`);
   assert.ok(s.fold.includes('준비물 없는 게임으로 바꾸기'),where);assert.deepEqual(s.switches,['data-gear-switch="none"'],where);
  }else{assert.match(s.front,/챙길 것 · 따로 없어요/,where);assert.ok(s.fold.includes(`${MAIN_KIND.tool.label}으로 바꾸기`),where);assert.deepEqual(s.switches,['data-gear-switch="gear"'],where);}
 }
 assert.ok(tools>=6);
 // 1~2학년은 놀이마다 챙길 것을 한자리에 모아 보여 주고, 단추 이름도 놀이로 부른다.
 for(const space of TODAY_SPACES){
  const s=await setup(LOW,space),gear=planGear(buildTodayPlan(s.settings,7));
  for(const g of gear)assert.ok(s.front.includes(g.title),`${space} ${g.title}`);
  assert.equal(/따로 챙길 것이 없어요/.test(s.front),gear.length===0,space);assert.ok(s.fold.includes('준비물 없는 놀이만 하기'),space);assert.deepEqual(s.switches,['data-gear-switch="none"'],space);
 }
 // 선생님 휴대폰을 리모컨으로 쓸 수 있다는 말은 이 화면에서 여는 1분 안내에 있다.
 assert.match(await guide('/today'),/대표 게임을 시작하면 ‘휴대폰 리모컨’ 버튼도 보여요/);
});

// ── 학년으로 찾기 ──────────────────────────────────────

test('어떻게 적어도 학년 검색은 ‘학년’ 조건과 같은 활동을 찾는다',()=>{
 const asks:Record<string,string[]>={
  [LOW]:['1학년','2학년','저학년','1~2학년','1-2학년','1,2학년','1·2학년','1∼2학년','1~2학년군','초1','초등 2학년','초등학교 1학년','2 학년','１학년','1학년 활동','2학년 체육 수업','1학년 3반'],
  [MID]:['3학년','4학년','중학년','3~4학년','3-4학년','3, 4학년','3학년 4학년','3~4학년군','초3','초등 4학년','3학년 활동','4학년 놀이 추천','3학년 2반','3학년용'],
  [HIGH]:['5학년','6학년','고학년','5~6학년','5·6학년','5/6학년','5~6학년군','초6','6학년 게임','5학년 체육'],
 };
 for(const [grade,queries] of Object.entries(asks)){
  const want=byGrade(grade);assert.ok(want.length>100,grade);
  for(const q of queries){assert.deepEqual(splitGradeQuery(q),{grades:[grade],rest:''},q);assert.deepEqual(ids(q),want,q);assert.deepEqual(ids(q,SOLO_ACTIVITIES),byGrade(grade,SOLO_ACTIVITIES),`혼자 하기 ${q}`);}
 }
});

test('학년과 다른 말을 함께 적으면 둘 다 맞는 활동만, 여러 학년이면 모두 할 수 있는 활동만 찾는다',()=>{
 for(const [q,grade,rest] of [['3학년 공',MID,'공'],['공 3학년',MID,'공'],['5학년 교실 준비운동',HIGH,'교실 준비운동'],['저학년 술래',LOW,'술래'],['고학년 표현 활동',HIGH,'표현 활동'],['1~2학년 짝',LOW,'짝']] as const){
  const rested=new Set(ids(rest)),want=byGrade(grade).filter(id=>rested.has(id));
  assert.ok(want.length>0,q);assert.deepEqual(ids(q),want,q);
 }
 const all=AVAILABLE_GAMES.filter(g=>GRADE_OPTIONS.every(x=>fitsGrade(g,x))).map(g=>g.type);
 assert.deepEqual(ids('1~6학년'),all);
 assert.deepEqual(ids('2,3학년'),AVAILABLE_GAMES.filter(g=>fitsGrade(g,LOW)&&fitsGrade(g,MID)).map(g=>g.type));
 assert.deepEqual(ids('3~6학년'),AVAILABLE_GAMES.filter(g=>fitsGrade(g,MID)&&fitsGrade(g,HIGH)).map(g=>g.type));
});

test('학년 뒤에 조사나 문장 부호를 붙이거나 학년을 이어 적어도 그 글자가 검색어로 남지 않는다',()=>{
 const asks:[string[],string[]][]=[
  [[LOW],['1학년이랑','1학년과 2학년','초 1','(2학년)','저학년은?','1학년들']],
  [[MID],['3학년이랑','3학년과 4학년','3학년4학년','3학년하고 4학년','초 3','초3?','초 3~4','초등 3 학년','3학년?','3학년!','3학년.','3학년으로','3학년들이랑','3학년의','3학년을 4학년 까지','중학년과 4학년','3학년 2반이랑','3학년이랑 활동']],
  [[HIGH],['6학년까지','초5랑 초6','고학년이랑','5학년과6학년']],
  [[LOW,MID],['1학년부터 3학년','1학년부터 3학년까지','1학년 부터 3학년 까지','1학년에서 4학년까지','1부터 4학년','초1부터 초3까지','초1~초3','1학년~3학년','2학년과 3학년','저학년과 중학년']],
  [[LOW,MID,HIGH],['1학년부터 6학년까지','2학년부터 5학년','저학년부터 고학년까지','저~고학년']],
 ];
 for(const [grades,queries] of asks){
  const fit=(pool:typeof AVAILABLE_GAMES)=>pool.filter(g=>grades.every(x=>fitsGrade(g,x))).map(g=>g.type),want=fit(AVAILABLE_GAMES);assert.ok(want.length>0);
  for(const q of queries){assert.deepEqual(splitGradeQuery(q),{grades,rest:''},q);assert.deepEqual(ids(q),want,q);assert.deepEqual(ids(q,SOLO_ACTIVITIES),fit(SOLO_ACTIVITIES),`혼자 하기 ${q}`);}
 }
 // 조사처럼 생긴 글자로 시작하는 낱말은 그대로 남기고, 다른 낱말에 붙은 부호는 뗀다.
 for(const [q,rest] of [['3학년과학','과학'],['3학년 이어달리기','이어달리기'],['3학년의자','의자'],['3학년과 피구','피구'],['3학년 공?','공'],['3학년 5분','5분'],['3학년 6모둠','6모둠'],['3학년 4대4','4대4'],['3학년에서 하는 공','하는 공']] as const)assert.deepEqual(splitGradeQuery(q),{grades:[MID],rest},q);
});

test('아주 긴 말을 넣어도 학년 찾기가 멈추지 않고, 검색어는 활동마다가 아니라 한 번만 읽는다',async()=>{
 const units=['고 ','저 중 ','저','3 ','3,','3 , ','초','초 3','초3,','학년','3학년','3학년 ','3학년과 ','3학년?','1부터 ','고,고 ','~ ','?',' ?','활동','2반 '];
 // 짧은 글부터 재서, 글자마다 두 배씩 느려지는 규칙이면 여기서 바로 걸린다.
 for(const size of [50,200,2000])for(const unit of units)for(const q of [unit.repeat(size).slice(0,size),`학년 ${unit.repeat(size).slice(0,size)}x`,`초${unit.repeat(size).slice(0,size)}x`,`${unit.repeat(size).slice(0,size)}학년`]){
  const start=performance.now();splitGradeQuery(q);const ms=performance.now()-start;
  assert.ok(ms<250,`${size}자 '${unit}…${q.slice(-4)}': ${Math.round(ms)}ms`);
 }
 const query='3학년 공놀이 찾기',whole=String.prototype.normalize;let reads=0;
 String.prototype.normalize=function(this:string,form?:string){if(String(this)===query)reads++;return whole.call(this,form);};
 try{await hub('/hub?view=all&q='+encodeURIComponent(query));}finally{String.prototype.normalize=whole;}
 assert.ok(reads>0&&reads<20,`검색어를 ${reads}번 읽었다`);
});

test('숫자가 든 이름과 말은 학년으로 읽지 않는다',()=>{
 for(const q of ['3번','6모둠','100m','4대4','3 대 3','5,6번','1~6모둠','10초 3번','10 초 3','초 3분','초 5분 놀이','초 3번','초3~5분','1부터 5까지','3분','5분','10초','초시계','4인','2명','3','3 4','13학년','7학년','학년','최고','저글링','중심','고무줄','8박','3점 슛','초록불','초대장','왕초보'])assert.deepEqual(splitGradeQuery(q),{grades:[],rest:q},q);
 // 모든 활동 이름은 그 이름으로 그대로 찾아진다.
 for(const g of AVAILABLE_GAMES){assert.deepEqual(splitGradeQuery(g.name).grades,[],g.name);assert.ok(ids(g.name).includes(g.type),g.name);}
 for(const g of GAMES)assert.deepEqual(splitGradeQuery(g.name).grades,[],g.name);
});

test('붙여 쓴 말은 띄어 쓴 말과 같은 활동을 찾는다',()=>{
 for(const [joined,spaced] of [['짝활동','짝 활동'],['짝놀이','짝 놀이'],['교실체육','교실 체육'],['교실놀이','교실 놀이'],['모둠활동','모둠 활동'],['체육관활동','체육관 활동'],['운동장놀이','운동장 놀이'],['표현활동','표현 활동'],['반전체','반 전체'],['반전체활동','반 전체 활동'],['3학년 짝활동','3학년 짝 활동']]){
  assert.deepEqual(ids(joined),ids(spaced),joined);assert.ok(ids(joined).length>0,joined);
 }
 assert.deepEqual(ids('교실 수업'),ids('교실'));assert.deepEqual(ids('짝 수업'),ids('짝'));
 // '수업'만 있거나 장소·인원이 아닌 말과 함께 있으면 예전처럼 글자 그대로 찾는다.
 assert.equal(ids('오늘 수업').length,0);
 assert.equal(ids('짝짝이체육').length,0);
});

test('‘초1’처럼 적어도 저학년 놀이터 바로가기가 보이고, 다른 학년에는 나오지 않는다',()=>{
 for(const q of ['저학년','1학년','초1','1,2학년'])assert.ok(matchShortcuts(q).some(s=>s.id==='low'),q);
 for(const q of ['3학년','고학년','2,3학년'])assert.ok(!matchShortcuts(q).some(s=>s.id==='low'),q);
});

test('결과가 없을 때의 추천도 그 학년이 할 수 있는 활동만 고른다',()=>{
 const none=similarSuggestions('피구',AVAILABLE_GAMES,99),mid=similarSuggestions('3학년 피구',AVAILABLE_GAMES,99);
 assert.ok(mid.games.length>0&&mid.games.length<none.games.length);
 assert.deepEqual(mid.games.map(g=>g.type),none.games.filter(g=>fitsGrade(g,MID)).map(g=>g.type));
 assert.equal(mid.reason,none.reason);
});

test('활동 화면: 학년을 적으면 무엇으로 찾았는지 알리고 학년 조건으로 바꿀 수 있다',async()=>{
 const html=await hub('/hub?q='+encodeURIComponent('3학년'));
 assert.match(html,/data-grade-hit="3~4학년군"/);assert.match(textOf(html),/학년 · 3~4학년.*학년 조건으로 고르기/);assert.doesNotMatch(html,/data-grade-clash/);
 const both=await hub('/hub?q='+encodeURIComponent('2,3학년'));
 assert.match(textOf(both),/모두 함께 할 수 있는 활동이에요/);assert.doesNotMatch(textOf(both),/학년 조건으로 고르기/);
 // 같은 학년을 조건으로도 골랐으면 같은 말을 두 번 하지 않는다.
 assert.doesNotMatch(await hub('/hub?view=all&grade='+encodeURIComponent(MID)+'&q='+encodeURIComponent('3학년')),/data-grade-hit/);
 assert.match(await hub('/solo?q='+encodeURIComponent('3학년'),true),/data-grade-hit/);
});

test('활동 화면: 학년 조건과 검색한 학년이 다르면 비우고 까닭과 바꾸는 단추를 보여 준다',async()=>{
 const html=await hub('/hub?view=all&grade='+encodeURIComponent(LOW)+'&q='+encodeURIComponent('5학년')),text=textOf(html);
 assert.match(html,/data-grade-clash/);assert.match(text,/맞는 활동이 없어요/);
 assert.match(text,/학년 조건은 ‘1~2학년군?’인데 검색칸의 학년은 ‘5~6학년군?’이에요/);
 assert.match(html,/data-grade-clash-fix/);assert.doesNotMatch(html,/data-game-card/);
 const plain=textOf(await hub('/hub?q='+encodeURIComponent('없는말없는말')));
 assert.match(plain,/학년은 검색칸 아래 ‘목적 · 영역 · 학년’에서도 고를 수 있어요/);
 // 학년과 함께 적은 다른 말 때문에 비었으면 무엇을 빼면 되는지 알려 준다.
 assert.match(textOf(await hub('/hub?q='+encodeURIComponent('3학년 없는말없는말'))),/맞는 활동이 없어요\. ‘없는말없는말’ 말을 빼고 찾아보세요/);
});
