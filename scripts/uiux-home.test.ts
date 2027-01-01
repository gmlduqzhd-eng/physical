import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {fitsSituation} from '../src/domain/quickPicks';
import {QUICK_SITUATIONS} from '../src/domain/quickSituations';
import {FEATURED_GAMES} from '../src/domain/featuredGames';
import {activityFit} from '../src/domain/activityFit';
import {RECENT_ACTIVITIES_MAX,parseRecentActivities,withRecentActivity} from '../src/application/recentActivities';
import {routeTitle} from '../src/domain/routeTitles';
import {HOME_VARIANTS,homeNodes,nodesOf,renderPage,shownIn} from './home-for-test';

const read=(path:string)=>readFileSync(path,'utf8');

test('each situation button leaves only featured activities that really fit, at least four of them',async()=>{
 // r162: 날씨·계절 상황(비 오는 날·추운 날·학기 초)을 더했다.
 assert.deepEqual(QUICK_SITUATIONS.map(s=>s.label),['5분 남았어요','교실에서','준비물 없이','강당·운동장에서','비 오는 날','추운 날 몸 데우기','학기 초 친해지기']);
 // round 178: 세 개씩 보여 주던 상자 대신 누른 상황의 활동이 목록에 모두 나온다. 맨 앞 세 개는 그때 보여 주던 세 개와 같다.
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 for(const s of QUICK_SITUATIONS){
  const page=nodesOf(await renderPage(createElement(ActivityLibrary),`/hub?situation=${s.id}`));
  const cards=page.filter(n=>'data-game-card' in n.attrs).map(n=>FEATURED_GAMES.find(g=>g.type===n.attrs['data-game-card']));
  assert.ok(cards.length>3,`${s.label} needs more than three featured activities`);
  for(const g of cards){assert.ok(g,'추천 활동만');assert.ok(fitsSituation(g,s.id),`${g.type} fits ${s.label}`);if(s.id==='five')assert.ok(activityFit(g).minutes<=5);}
  assert.deepEqual(page.filter(n=>'data-quick-situation' in n.attrs&&n.attrs['aria-pressed']==='true').map(n=>n.attrs['data-quick-situation']),[s.id]);
 }
});

test('recent activities keep the newest first, without repeats, and ignore broken saved values',()=>{
 assert.deepEqual(withRecentActivity(['a','b'],'b'),['b','a']);
 assert.deepEqual(withRecentActivity([],'sig-boss-raid'),['sig-boss-raid']);
 assert.deepEqual(parseRecentActivities(['a',3,null,'a','<script>','b']),['a','b']);
 assert.deepEqual(parseRecentActivities('a'),[]);assert.deepEqual(parseRecentActivities(null),[]);
 const many=Array.from({length:20},(_,i)=>`g-${i}`);
 assert.equal(parseRecentActivities(many).length,RECENT_ACTIVITIES_MAX);
 assert.equal(withRecentActivity(many,'new')[0],'new');
 // 혼자 하기와 수업방 대결에서는 적지 않는다.
 assert.match(read('src/presentation/GamePlayPage.tsx'),/if\(!soloMode&&!hasBattle\)recordRecentActivity\(gameType\)/);
});

test('home always shows the solo, lesson, student, hub and tools ways; the hub keeps recent and favourite activities in its conditions',async()=>{
 const home=read('src/presentation/UnifiedHomePage.tsx');
 // 어느 폭에서나 혼자·수업(오늘 수업)·학생·활동 찾기·수업 도구 다섯 길은 보인다.
 const nodes=await homeNodes();
 for(const v of HOME_VARIANTS){
  const links=shownIn(nodes,v).filter(n=>n.tag==='a');
  assert.ok(links.some(n=>/^\/today\?/.test(n.attrs.href)),v);
  for(const door of ['solo','student'])assert.equal(links.filter(n=>n.attrs['data-home-door']===door).length,1,`${v} ${door}`);
  for(const way of ['data-home-all','data-home-tools'])assert.equal(links.filter(n=>way in n.attrs).length,1,`${v} ${way}`);
 }
 // round 178: 지난번에 한 활동은 정렬 '최근에 한 것 먼저', 즐겨찾기는 '⭐ 즐겨찾기만'으로 '조건' 안에 있다(보이는 모습은 r176-first-screen이 확인). 처음 화면의 '지난번에 한 활동' 줄은 r179-home-cards가 본다.
 const {ActivityLibrary}=await import('../src/presentation/ActivityLibrary');
 const folded=nodesOf(await renderPage(createElement(ActivityLibrary),'/hub')).filter(n=>n.parents.some(p=>'data-conditions' in p.attrs));
 assert.deepEqual(folded.filter(n=>n.tag==='option'&&n.attrs.value==='recent').map(n=>n.text),['최근에 한 것 먼저']);
 assert.deepEqual(folded.filter(n=>'data-fav-toggle' in n.attrs).map(n=>n.text),['⭐ 즐겨찾기만']);
 // 예전 자리표로 들어오면 활동 찾기로 가고, 거기서 머리글 '더보기'가 열린다(열리는 일은 r178-more가 확인).
 assert.match(home,/isMoreAnchor\(hash\)/);
});

test('hub cards are compact: name, one-line rule, people and time, open button; the rest sits under 자세히',()=>{
 const hub=read('src/presentation/ActivityLibrary.tsx');
 const card=hub.slice(hub.indexOf('catalog-card-compact'),hub.indexOf("{!games.length && <div role=\"status\""));
 const more=card.indexOf('<details className="activity-card-more"');
 assert.ok(more>0);
 const top=card.slice(0,more),rest=card.slice(more);
 for(const part of ['activity-name-link','data-card-rule','data-card-meta','card-open','activity-fav'])assert.ok(top.includes(part),`first screen: ${part}`);
 for(const part of ['data-situation','activity-finish','activity-tags','<ActivityDetails','/teacher/setup?game='])assert.ok(rest.includes(part)&&!top.includes(part),`folded: ${part}`);
 assert.match(rest,/<summary aria-label=\{`\$\{g\.name\} 자세히`\}>자세히<\/summary>/);
 // 카드마다 채운 주 버튼을 두지 않는다. round 178: 수업방에서 고를 때의 '이 활동 선택'도 같다(채운 단추는 '하나 뽑기'로 뽑힌 활동의 것 하나).
 assert.doesNotMatch(top,/className="primary/);
 assert.match(top,/className="secondary button-wide card-open"/);
 const css=read('src/presentation/ActivityLibrary.css');
 assert.match(css,/\.catalog-card-compact \.activity-oneline\{[^}]*-webkit-line-clamp:2/);
});

test('text size and TV mode are reachable from the header and the check page',()=>{
 const header=read('src/presentation/components/HeaderUtilities.tsx');
 assert.match(header,/<TextScaleButton\/><TvModeButton\/><ThemeButton\/>/);assert.match(header,/to="\/display-check"/);
 const page=read('src/presentation/DisplayCheckPage.tsx');
 assert.match(page,/뒤에서 보여요\?/);
 for(const scale of ['normal','large','xlarge'])assert.ok(page.includes(`id:'${scale}'`),scale);
 assert.match(page,/<TvModeButton\/>/);assert.match(page,/data-sample-signal/);
 assert.match(read('src/presentation/TeacherGuidePage.tsx'),/to="\/display-check"/);
 assert.match(read('src/App.tsx'),/path="\/display-check"/);
 assert.equal(routeTitle('/display-check').startsWith('뒤에서 보여요?'),true);
 // 아이콘 줄은 한 줄로 오른쪽에 붙고, 좁으면 넘치지 않고 줄을 바꾼다.
 const toolbar=read('src/presentation/components/HeaderToolbar.css');
 assert.match(toolbar,/display:flex; flex-wrap:nowrap/);assert.match(toolbar,/repeat\(auto-fit,minmax\(44px,1fr\)\)/);
});
