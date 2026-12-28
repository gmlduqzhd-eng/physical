// r179: 처음 화면의 그림 카드·도구·최근에 연 활동. 처음 화면이 활동 자료를 받지 않게 이름을 따로 적어 두었으므로(homeCards.ts), 진짜 자료와 같은지 여기서 본다.
import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createElement} from 'react';
import {HOME_CARDS,HOME_CARDS_A_DAY,HOME_DAYS,HOME_TOOLS,RECOMMENDED_COUNT,homeCardsOn} from '../src/domain/homeCards';
import {FEATURED_GAMES,isLowOnly} from '../src/domain/featuredGames';
import {LOW_PLAYS} from '../src/domain/lowPlays';
import {mainOf} from '../src/domain/todayMains';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {activityFit} from '../src/domain/activityFit';
import {NOT_FOR_LOW} from '../src/domain/lowGradeReview';
import {PACED_ONCE_SECONDS} from '../src/domain/todayLesson';
import {fitsSituation} from '../src/domain/quickPicks';
import {CLASS_TOOLS} from '../src/domain/classTools';
import {SCREEN} from '../src/domain/glossary';
import {homeGame,mergedTargetId} from '../src/domain/homeCatalog';
import {FAVORITES_KEY,RECENT_ACTIVITIES_KEY,hasSavedActivities} from '../src/application/savedActivityKeys';
import {HOME_VARIANTS,appRoutes,cssOf,homeNodes,isControl,linksOf,nodesOf,renderPage,shownIn,styleOf,type HtmlNode} from './home-for-test';

// 자동 검사 컴퓨터는 세계 표준시라 '이 기기의 자정'과 '세계 표준시의 자정'이 같다. 한국 시각으로 맞춰야 날짜를 잘못 세는 것이 드러난다.
process.env.TZ='Asia/Seoul';
const read=(path:string)=>readFileSync(path,'utf8');
const DAY=24*60*60*1000;
const has=(nodes:readonly HtmlNode[],attr:string)=>nodes.filter(n=>attr in n.attrs);

/** 카드에 적을 학년. 1~6학년 모두 할 수 있으면 적지 않는다. */
const gradeOf=(grades:readonly string[])=>{const low=grades.includes('1~2학년'),mid=grades.includes('3~4학년군'),high=grades.includes('5~6학년군');return low&&mid&&high?undefined:!low&&mid&&high?'3학년부터':low&&!mid&&!high?'1~2학년':!low&&mid&&!high?'3~4학년':`확인 필요: ${grades.join()}`;};

test('그림 카드의 이름·그림·시간·학년·준비물은 활동 자료와 같고, 모두 지금 할 수 있는 추천 활동이거나 저학년 놀이터의 놀이다',()=>{
 assert.equal(new Set(HOME_CARDS.map(c=>c.id)).size,HOME_CARDS.length);
 for(const card of HOME_CARDS){
  const game=AVAILABLE_GAMES.find(g=>g.type===card.id);assert.ok(game,`${card.id}: 지금 할 수 있는 활동이 아니다`);
  // 1~2학년만 하는 놀이는 추천 활동(전 학년 목록)에 넣지 않으므로 저학년 놀이터에 있는지 본다.
  assert.ok(FEATURED_GAMES.includes(game)||isLowOnly(game)&&LOW_PLAYS.some(p=>p.id===card.id),`${card.name}: 추천 활동도 저학년 놀이터의 놀이도 아니다`);
  const fit=activityFit(game);
  assert.deepEqual([card.name,card.emoji,card.minutes],[game.name,game.emoji,fit.minutes],card.id);
  // 모든 학년에 맞지 않으면 카드에 적는다. 저학년에게 어렵다고 살펴본 활동은 반드시 '3학년부터'이거나 저학년이 빠져 있다.
  assert.equal(card.grade,gradeOf(game.grades),`${card.name}: 학년`);if(Object.hasOwn(NOT_FOR_LOW,card.id))assert.ok(card.grade&&card.grade!=='1~2학년',card.name);
  // 휴대폰 놀이는 재어 본 시간과도 같다('오늘 수업'은 같은 놀이를 '한 번 약 3분'이라고 적는다).
  if(card.id.startsWith('phone-play-'))assert.equal(card.minutes,Math.round(PACED_ONCE_SECONDS/60),card.name);
  // 카드마다 '반 전체'라고 적는다. 모둠 활동은 여러 모둠이 한꺼번에 하는 방법이 적힌 규칙·시계 화면으로 열 때만 된다(round 180).
  assert.ok(card.to?card.to===`/hub/screen/${card.id}`&&/한꺼번에/.test(mainOf(card.id)?.how??''):fit.wholeClass,`${card.name}: 반 전체`);
  assert.ok(fitsSituation(game,'classroom'),`${card.name}: 교실`);
  // 준비물이 드는 활동에만, 그리고 빠짐없이 무엇이 드는지 적는다.
  assert.equal(!card.prep,fitsSituation(game,'noprep'),`${card.name}: 준비물`);if(card.prep)assert.ok(mainOf(card.id)!.gear.some(x=>x.includes(card.prep!)),`${card.name}: ${card.prep}`);
  // 한 줄에 읽히는 짧은 말. 두 문장이면 두 줄로 나뉘어도 읽히게 한 문장이 12자를 넘지 않는다. 이름을 되풀이하지 않는다.
  const says=card.line.match(/[^.!?]+(?:[.?]|!(?!”))|.+$/g)??[];
  assert.ok((card.line.length<=20||says.length===2&&says.every(x=>x.trim().length<=12))&&/[.!]$/.test(card.line)&&!card.line.includes(card.name),card.line);
 }
});

test('추천 활동 수는 활동 찾기가 처음에 보여 주는 수와 같다',async()=>{
 assert.equal(RECOMMENDED_COUNT,FEATURED_GAMES.length);
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 const hub=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub'));
 assert.ok(hub.some(n=>n.tag==='h2'&&n.text.endsWith(`추천 활동 ${RECOMMENDED_COUNT}개`)));
 const all=has(await homeNodes(),'data-home-all');assert.deepEqual(all.map(n=>[n.text,n.attrs.href]),[[`추천 활동 ${RECOMMENDED_COUNT}개 모두 보기 →`,'/hub']]);
});

test('그림 카드는 날마다 네 장씩 바뀌고, 같은 날에는 늘 같다. 한 바퀴에 모든 카드가 한 번씩 나온다',()=>{
 assert.equal(HOME_CARDS.length%HOME_CARDS_A_DAY,0);
 const sets=HOME_CARDS.length/HOME_CARDS_A_DAY;
 assert.equal(new Date(2026,11,20).getTimezoneOffset(),-540,'한국 시각으로 돈다');
 for(let d=0;d<400;d++){
  const noon=new Date(2026,11,20+d,12),cards=homeCardsOn(noon);
  assert.equal(cards.length,HOME_CARDS_A_DAY);assert.equal(new Set(cards.map(c=>c.emoji)).size,HOME_CARDS_A_DAY,'한 화면에 같은 그림이 두 번 나오지 않는다');
  // 이 기기의 자정에 바뀐다(학교에 있는 동안 바뀌지 않게).
  for(const [h,m] of [[0,0],[8,59],[9,0],[23,59]])assert.equal(homeCardsOn(new Date(2026,11,20+d,h,m))[0],cards[0],`${d}일째 ${h}시`);
  const round=Array.from({length:sets},(_,i)=>homeCardsOn(new Date(2026,11,20+d+i,12))).flat();
  assert.equal(new Set(round).size,HOME_CARDS.length,`${d}일째부터 ${sets}일`);
 }
 // 기기 시계가 1970년보다 앞으로 잘못되어 있어도 네 장이 나온다.
 assert.equal(homeCardsOn(new Date(1969,0,2)).length,HOME_CARDS_A_DAY);
});

test('어느 날에 열어도 처음 화면의 모양과 단추 수가 같고, 카드는 그 활동으로 바로 간다',async()=>{
 const counts=new Set<number>();
 for(let d=0;d<3;d++){
  mock.timers.enable({apis:['Date'],now:Date.UTC(2026,11,24,3)+d*DAY});
  try{
   const want=homeCardsOn(new Date()),home=await homeNodes();
   for(const v of HOME_VARIANTS){
    const shown=shownIn(home,v),cards=has(shown,'data-home-card');counts.add(shown.filter(isControl).length);
    assert.deepEqual(cards.map(n=>n.attrs.href),want.map(c=>c.to??`/play/${c.id}`));
    for(const [i,card] of cards.entries())assert.equal(card.text,`${want[i].emoji} ${want[i].name} ${want[i].line} ${want[i].grade?`${want[i].grade} · `:''}반 전체 · ${want[i].minutes}분${want[i].prep?` · 준비물 ${want[i].prep}`:''}`);
    // 그림은 화면 낭독기가 읽지 않는다.
    assert.ok(shown.filter(n=>n.classes.includes('home-picture-art')).every(n=>n.attrs['aria-hidden']==='true'));
   }
  }finally{mock.timers.reset();}
 }
 assert.deepEqual([...counts],[28]); // round 189: 소개 영상 단추를 다시 켜서 27개에서 하나 늘었다
});

test('앱이 맡는 일의 이름과 그림은 눌렀을 때 열리는 도구·활동·화면과 같다',async()=>{
 for(const tool of HOME_TOOLS){
  const id=new URL(tool.to,'http://x').searchParams.get('tool');
  if(id){const real=CLASS_TOOLS.find(t=>t.id===id);assert.ok(real,tool.to);assert.deepEqual([tool.id,tool.label,tool.icon],[real.id,real.label,real.icon]);}
 }
 const captain=AVAILABLE_GAMES.find(g=>g.type==='sig-signal-captain')!;assert.equal(HOME_TOOLS.find(t=>t.id==='signal')!.icon,captain.emoji);
 assert.deepEqual(HOME_TOOLS.filter(t=>!t.to.includes('?')).map(t=>[t.to,t.label]),[[`/play/${captain.type}`,captain.name],['/class-progress',SCREEN.records]]);
 assert.equal(new Set(HOME_DAYS.map(d=>d.id)).size,HOME_DAYS.length);
 assert.deepEqual(has(shownIn(await homeNodes(),'wide'),'data-home-low').map(n=>[n.text,n.attrs.href]),[[`🐣 ${SCREEN.low}`,'/hub/low']]);
 assert.ok(appRoutes().some(r=>r.path==='/hub/low'));
});

// ── 최근에 연 활동 ─────────────────────────────────────

/** 이 기기에 적어 둔 것이 있는 채로 연다. */
async function withSaved(saved:Record<string,unknown>,run:()=>Promise<void>){
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),store=new Map(Object.entries(saved).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]));
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v),removeItem:(k:string)=>void store.delete(k)}});
 try{await run();}finally{if(before)Object.defineProperty(globalThis,'localStorage',before);else delete (globalThis as {localStorage?:unknown}).localStorage;}
}
const mine=async()=>{const {default:HomeMine}=await import('../src/presentation/components/HomeMine');return nodesOf(await renderPage(createElement(HomeMine),'/'));};
const chips=(nodes:readonly HtmlNode[])=>has(nodes,'data-home-mine-link').map(n=>n.attrs['data-home-mine-link']);

test('처음 온 기기에는 최근에 연 활동 줄이 없고, 활동을 열거나 즐겨찾기를 담은 기기에만 자리가 생긴다',async()=>{
 const strip=async()=>(await homeNodes()).filter(n=>n.classes.includes('home-mine')).length;
 for(const empty of [{},{[RECENT_ACTIVITIES_KEY]:[]},{[RECENT_ACTIVITIES_KEY]:'깨진 값',[FAVORITES_KEY]:'{}'}])await withSaved(empty,async()=>{assert.equal(hasSavedActivities(),false);assert.equal(await strip(),0);});
 for(const key of [RECENT_ACTIVITIES_KEY,FAVORITES_KEY])await withSaved({[key]:['sig-boss-raid']},async()=>{assert.equal(hasSavedActivities(),true);assert.equal(await strip(),1);});
 // 활동 이름이 모두 든 목록은 그때만 받는다. 받지 못해도 화면이 깨지지 않는다.
 assert.match(read('src/presentation/UnifiedHomePage.tsx'),/lazy\(\(\) => import\('\.\/components\/HomeMine'\)\.catch\(\(\) => \(\{ default: \(\) => null \}\)\)\)/);
 assert.match(read('src/presentation/UnifiedHomePage.tsx'),/\{hasMine && <Suspense /);
});

test('최근에 연 활동은 세 개까지, 즐겨찾기는 몇 개인지 한 줄로만 보여 준다(누를 것 네 개까지)',async()=>{
 await withSaved({[RECENT_ACTIVITIES_KEY]:['sig-move-bingo','stretch','musical_freeze','sig-boss-raid'],[FAVORITES_KEY]:['stretch','sig-memory-relay']},async()=>{
  const nodes=await mine();
  assert.deepEqual(nodes.filter(n=>n.tag==='h2').map(n=>n.text),['최근에 연 활동']);
  assert.deepEqual(chips(nodes),['sig-move-bingo','stretch','musical_freeze']);
  for(const n of has(nodes,'data-home-mine-link')){const g=homeGame(n.attrs['data-home-mine-link'])!;assert.deepEqual([n.text,n.attrs.href],[`${g.emoji} ${g.name}`,`/play/${g.type}`]);}
  assert.deepEqual(has(nodes,'data-home-favorites').map(n=>[n.text,n.attrs.href]),[['⭐ 즐겨찾기 2개 보기 →','/hub?fav=1']]);
  assert.ok(nodes.filter(isControl).length<=4);
 });
 // 즐겨찾기만 있으면 그 활동을 바로 보여 준다.
 await withSaved({[FAVORITES_KEY]:['stretch','sig-memory-relay']},async()=>{const nodes=await mine();assert.deepEqual(nodes.filter(n=>n.tag==='h2').map(n=>n.text),['⭐ 즐겨찾기']);assert.deepEqual(chips(nodes),['stretch','sig-memory-relay']);});
 await withSaved({[RECENT_ACTIVITIES_KEY]:['stretch']},async()=>{const nodes=await mine();assert.deepEqual(linksOf(nodes),['/play/stretch']);});
});

test('예전 번호로 적어 둔 활동은 지금 활동으로 바꿔 한 번만, 없는 활동은 빼고 보여 준다',async()=>{
 const now=mergedTargetId('exp-phone-01');assert.ok(now&&now!=='exp-phone-01');
 await withSaved({[RECENT_ACTIVITIES_KEY]:['exp-phone-01',now,'no-such-game','stretch']},async()=>assert.deepEqual(chips(await mine()),[now,'stretch']));
 await withSaved({[RECENT_ACTIVITIES_KEY]:['no-such-game']},async()=>assert.deepEqual([(await mine()).filter(n=>n.tag==='section').length,linksOf(await mine()).length],[0,0]));
});

test('저장 자리의 이름은 활동을 적는 쪽·즐겨찾기를 담는 쪽과 같다',async()=>{
 const favorites=await import('../src/application/useActivityFavorites');
 assert.equal(favorites.FAVORITES_KEY,FAVORITES_KEY);
 const recent=await import('../src/application/recentActivities');
 await withSaved({},async()=>{recent.recordRecentActivity('stretch');assert.equal(hasSavedActivities(),true);assert.deepEqual(recent.readRecentActivities(),['stretch']);});
 assert.ok(existsSync('src/presentation/components/HomeMine.tsx'));
});

test('그림 카드의 옅은 바탕색은 어두운 화면에서 어두운 색으로 바뀐다',async()=>{
 const css=cssOf('src/presentation/UnifiedHomePage.tsx'),root=(await homeNodes()).find(n=>n.classes.includes('unified-home'))!;
 for(const name of ['--home-sun','--home-peach','--home-sky']){
  const bright=(dark:boolean)=>{const m=/^rgb\((\d+),(\d+),(\d+)\)$/.exec(styleOf(css,root,name,'',dark).at({width:1366,height:768})??'');assert.ok(m,name);return (Number(m[1])+Number(m[2])+Number(m[3]))/3;};
  assert.ok(bright(false)>200&&bright(true)<90,name);
 }
});
