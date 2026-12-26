// r180(처음 화면): 배치는 그대로 두고 글·영상 단추·그림 카드만 바꾼 것을 지킨다. 영상 단추는 r119, 카드 하나하나가 활동 자료와 같은지는 r179가 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {HOME_CARDS,HOME_CARDS_A_DAY,type HomeCard} from '../src/domain/homeCards';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {isFeatured} from '../src/domain/featuredGames';
import {routeTitle} from '../src/domain/routeTitles';
import {HOME_VARIANTS,appRoutes,cssOf,homeNodes,nodesOf,renderPage,shownIn,styleOf} from './home-for-test';

const read=(path:string)=>readFileSync(path,'utf8');
const home=await homeNodes();
const SETS:readonly HomeCard[][]=Array.from({length:HOME_CARDS.length/HOME_CARDS_A_DAY},(_,i)=>HOME_CARDS.slice(i*HOME_CARDS_A_DAY,(i+1)*HOME_CARDS_A_DAY));
const can=(card:HomeCard,grade:1|3|5)=>!card.grade||card.grade===({1:'1~2학년',3:'3~4학년',5:''} as const)[grade]||card.grade==='3학년부터'&&grade>=3;

// r181: 셋째 줄 '놀이가 도는 동안 선생님은 아이들 곁에 있어요.'가 생겼다(둘째 묶음까지 끝나 쓸 수 있게 된 말).
test('배너의 세 줄은 무슨 앱인지 말한다: 선생님·초등·체육·40분·TV, 로그인과 학생 폰이 없어도 된다는 것, 놀이가 도는 동안 선생님은 아이들 곁에 있다는 것',()=>{
 for(const v of HOME_VARIANTS){
  const shown=shownIn(home,v),words=shown.find(n=>n.classes.includes('home-sky-text'))!,lines=shown.filter(n=>n.tag==='span'&&n.parents.at(-1)?.tag==='p'&&n.parents.includes(words)).map(n=>n.text);
  assert.deepEqual(lines,['선생님을 위한 초등 체육 앱이에요.','로그인도 학생 폰도 없이 TV로 바로 40분 수업해요.','놀이가 도는 동안 선생님은 아이들 곁에 있어요.'],v);
  assert.equal(words.text,`무엇을 할까요? ${lines.join(' ')}`,`${v}: 배너에는 제목과 이 세 줄뿐이다`);
 }
 // 지키지 못하는 약속은 쓰지 않는다: 줄 세우기·모둠 나누기·판 사이에는 선생님이 화면 앞에 온다.
 assert.doesNotMatch(read('src/presentation/UnifiedHomePage.tsx'),/40분 내내|내내 아이들|\d+번 이하/);
});

test('세 줄은 한 문장이 한 줄씩이고, 낱말 가운데서 끊기지 않는다(글씨를 키운 화면·좁은 폰 포함)',()=>{
 const css=cssOf('src/presentation/UnifiedHomePage.tsx'),lines=home.filter(n=>n.tag==='span'&&n.parents.at(-1)?.tag==='p'&&n.parents.some(p=>p.classes.includes('home-sky-text')));
 assert.equal(new Set(lines.map(n=>n.text)).size,3);
 for(const line of lines)for(const screen of [{width:1920,height:1080},{width:1280,height:720},{width:820,height:1180},{width:390,height:844},{width:360,height:640},{width:844,height:390}]){
  assert.equal(styleOf(css,line,'display').at(screen),'block');assert.equal(styleOf(css,line,'text-wrap').at(screen),'balance');
  assert.equal(styleOf(css,line.parents.at(-1)!,'word-break').at(screen),'keep-all');
 }
});

test('브라우저 탭 제목과 검색 설명에도 초등 체육이 드러난다',()=>{
 const html=read('index.html'),title=html.match(/<title>([^<]+)<\/title>/)![1];
 assert.equal(title,routeTitle('/'));
 for(const text of [title,html.match(/name="description" content="([^"]+)"/)![1],html.match(/og:description" content="([^"]+)"/)![1]])assert.match(text,/초등 체육/);
});

test('그림 카드 열두 장: 규칙과 화면이 어긋나는 셋은 빠지고, 깜짝 얼음·풍선 배구·동물 얼음 놀이가 들어 있다',()=>{
 assert.equal(HOME_CARDS.length,12);const ids=HOME_CARDS.map(c=>c.id);
 for(const id of ['phone-play-036','phone-play-031','phone-play-010']){assert.ok(!ids.includes(id),id);assert.ok(AVAILABLE_GAMES.some(g=>g.type===id)&&isFeatured(id),`${id}: 활동 찾기에서는 지우지 않는다`);}
 for(const id of ['sig-surprise-freeze','desk-balloon-volley','low-animal-freeze'])assert.ok(ids.includes(id),id);
 assert.ok(SETS[0].some(c=>c.id==='sig-surprise-freeze'),'깜짝 얼음은 첫째 묶음');
});

test('어느 묶음에서나 그림이 겹치지 않고, 얼음 놀이는 하나씩이며, 1~2학년은 두 장부터·3~6학년은 세 장부터 할 수 있다',()=>{
 for(const [i,set] of SETS.entries()){
  assert.equal(new Set(set.map(c=>c.emoji)).size,HOME_CARDS_A_DAY,`${i+1}째 묶음: 그림`);
  assert.equal(set.filter(c=>c.name.includes('얼음')).length,1,`${i+1}째 묶음: 얼음 놀이`);
  assert.ok(set.filter(c=>can(c,1)).length>=2,`${i+1}째 묶음: 1~2학년`);
  for(const grade of [3,5] as const)assert.ok(set.filter(c=>can(c,grade)).length>=3,`${i+1}째 묶음: ${grade}학년`);
  assert.ok(set.filter(c=>c.prep).length<=1,`${i+1}째 묶음: 준비물이 드는 것은 하나까지`);
 }
});

test('풍선 배구 카드는 준비물을 보이고, 반 전체가 한꺼번에 하는 규칙·시계 화면으로 연다',async()=>{
 const card=HOME_CARDS.find(c=>c.id==='desk-balloon-volley')!;
 assert.deepEqual([card.prep,card.to],['풍선','/hub/screen/desk-balloon-volley']);assert.deepEqual(HOME_CARDS.filter(c=>c.prep||c.to),[card]);
 assert.ok(appRoutes().some(r=>r.path==='/hub/screen/:gameType'));
 const {Routes,Route}=await import('react-router-dom'),{ClassScreenPage}=await import('../src/presentation/ClassScreenPage');
 const page=nodesOf(await renderPage(createElement(Routes,null,createElement(Route,{path:'/hub/screen/:gameType',element:createElement(ClassScreenPage)})),card.to));
 const one=(attr:string)=>{const found=page.filter(n=>attr in n.attrs);assert.equal(found.length,1,attr);return found[0].text;};
 assert.ok(page.some(n=>n.tag==='h1'&&n.text===`${card.emoji} ${card.name}`));
 assert.match(one('data-class-how'),/^반 전체로 하기 · .*모둠마다 풍선 하나로 한꺼번에/);assert.match(one('data-class-gear'),/풍선/);
 assert.ok(page.some(n=>n.tag==='button'&&n.text==='▶ 시작'));
});
