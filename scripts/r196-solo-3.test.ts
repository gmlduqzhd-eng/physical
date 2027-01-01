import test from 'node:test';
import assert from 'node:assert/strict';
import {MISTAKE_ROUNDS,keeperSet,mistake} from '../src/domain/solo/battles';
import {EMPTY_BOOK,MADE_MAX,addMade,parseBook} from '../src/domain/solo/book';
import {BACK_WORDS,FRONT_WORDS,MOTIONS,POSTURES,SPEEDS,danceCode,moveCode,readMade,type Invention} from '../src/domain/solo/making';
import {SOLO_PLAYS} from '../src/domain/solo/index';
import {SOLO_PLAYS_3} from '../src/domain/solo/plays';
import {keepRounds,slowRounds} from '../src/domain/solo/rhythms';
import {MOVE_CARDS,addRounds,frogCalls,nextRounds} from '../src/domain/solo/riddles';
import {SCAPES,scapeRounds} from '../src/domain/solo/sounds';
import {mixMove} from '../src/presentation/components/solo/dropPoses';
import {playThrough} from './solo-player-for-test';

const TRIES=200;
const first=(_:unknown,items:readonly {id:string}[])=>items[0].id;
const any=(_:unknown,items:readonly {id:string}[])=>items[Math.floor(Math.random()*items.length)].id;

test('3차 묶음은 놀이 열한 개이고, 모두 합쳐 스물일곱 개다',()=>{
 assert.deepEqual(SOLO_PLAYS_3.map(p=>p.kind),['battle','battle','sound','sound','sound','sound','riddle','riddle','riddle','make','make']);assert.equal(SOLO_PLAYS.length,27);
});
test('골키퍼: 발끝이 가리킨 쪽으로 공이 가고, 막을 쪽도 같다',()=>{
 for(let i=0;i<TRIES;i++)for(const c of keeperSet().cues){
  const side=c.go.lane!;assert.equal(c.answer,side);assert.equal(c.ready.move,{left:'aimLeft',right:'aimRight',center:'aimFront'}[side as 'left']);assert(c.ready.ms>=900);
 }
 const r=playThrough('solo-battle-keeper',first);assert.equal(r.outcome.metrics['막은 공'],'여덟 번 모두');assert(r.cues.includes('막아요!')&&!r.cues.includes('피해요!'));
});
test('실수 찾기: 꼭 하나만 틀리고, 틀린 동작은 내가 고르지 않은 것이다',()=>{
 const all=MOVE_CARDS.map(c=>c.move);
 for(let i=0;i<TRIES;i++){const picked=all.slice(i%5,i%5+3),m=mistake(picked,all);assert.deepEqual(m.shown.map((x,n)=>x!==picked[n]?n:-1).filter(n=>n>=0),[m.at]);assert(!picked.includes(m.shown[m.at]));}
 const r=playThrough('solo-battle-mistake',(seen,items)=>seen.step==='find'?String(seen.node.props['data-wrong']):items.find(x=>!(seen.nodes.find(n=>Array.isArray(n.props.picked))!.props.picked as string[]).includes(x.id))!.id);
 assert.match(r.outcome.headline,/모두 찾았어요/);assert.equal(r.outcome.metrics['찾은 실수'],`${MISTAKE_ROUNDS}번 중 ${MISTAKE_ROUNDS}번`);
});
test('사라지는 박자: 소리가 있는 박, 없는 박, 돌아오는 박이 차례로 있고 뒤로 갈수록 오래 사라진다',()=>{
 for(let i=0;i<TRIES;i++){const r=keepRounds();assert.deepEqual(r.map(x=>x.gap),[4,4,8,8]);assert(r.every(x=>x.lead>=8&&x.lead%4===0&&x.back>=4&&x.ms>=500));}
 const r=playThrough('solo-sound-keep',first);assert(['hello','walk','gone','back','ask'].every(s=>r.steps.includes(s)));
});
test('소리 탐험가: 한 판에 서로 다른 소리 다섯, 무슨 소리인지는 들은 다음에 말한다',()=>{
 for(let i=0;i<TRIES;i++)assert.equal(new Set(scapeRounds().map(s=>s.id)).size,5);
 const r=playThrough('solo-sound-explore',first);
 const told=r.said.filter(t=>SCAPES.some(s=>s.say===t));assert.equal(told.length,5);
 assert.equal(r.steps.filter(s=>s==='listen').length,5);assert(!r.cues.filter(c=>c.includes('무슨 소리')).some(c=>SCAPES.some(s=>c.includes(s.label))));
});
test('느려지는 음악: 판마다 가장 느린 때가 있고, 음악이 끊기면 멈춘다',()=>{
 for(let i=0;i<TRIES;i++)for(const r of slowRounds()){assert(r.tempos.includes('slowest')&&r.tempos.includes('normal'));assert.equal(r.notes.length,8);}
 const r=playThrough('solo-sound-slow',first);assert.equal(r.cues.filter(c=>c==='멈춰요!').length,4);assert(r.seconds<=120,String(r.seconds));
});
test('내 몸 악기: 내가 고른 소리 여덟 개가 그대로 곡이 된다',()=>{
 const want=['belly','knee','clap','stomp','clap','clap','belly','stomp'];
 const r=playThrough('solo-sound-body',()=>want.shift()!);assert.equal(r.outcome.metrics['내 곡'],'통 탁 짝 쿵 / 짝 짝 통 쿵');assert(r.cues.includes('🫵 너 혼자!'));
});
test('동작 더하기: 답이 맞고, 보기 안에 답이 한 번만 있고, 아홉을 넘지 않는다',()=>{
 for(let i=0;i<TRIES;i++)for(const r of addRounds()){
  assert.equal(r.total,r.parts.reduce((n,p)=>n+p.n,0)*(r.groups??1));assert(r.total>=2&&r.total<=9);assert.equal(new Set(r.options).size,r.options.length);assert(r.options.includes(r.total)&&r.options.length>=3&&r.options.every(n=>n>0));
  assert.equal(new Set(r.parts.map(p=>p.move)).size,r.parts.length);
 }
 const right=playThrough('solo-riddle-add',seen=>String(seen.node.props['data-total']));assert.match(right.outcome.headline,/모두 맞혔어요/);
 const wrong=playThrough('solo-riddle-add',(seen,items)=>items.find(x=>x.id!==String(seen.node.props['data-total']))!.id);assert.match(wrong.outcome.headline,/0문제/);
});
test('다음은 뭘까: 보여 준 차례만으로 답을 알 수 있다',()=>{
 for(let i=0;i<TRIES;i++)for(const r of nextRounds()){
  assert(r.shown.length>=4&&r.shown.length<=8);assert(r.shown.includes(r.next),'답은 이미 나온 동작이다');assert.equal(new Set(r.options).size,3);assert(r.options.includes(r.next));
 }
 const r=playThrough('solo-riddle-next',seen=>String(seen.node.props['data-next']));assert.match(r.outcome.headline,/모두 찾았어요/);
});
test('청개구리: 앞의 절반은 모두 거꾸로, 진짜로는 뒤의 절반에만 섞인다',()=>{
 for(let i=0;i<TRIES;i++){
  const c=frogCalls();assert.equal(c.length,12);assert(c.slice(0,6).every(x=>!x.real));const real=c.slice(6).filter(x=>x.real).length;assert(real===2||real===3);
  assert(c.every((x,n)=>n===0||x.call.replace('진짜로 ','')!==c[n-1].call.replace('진짜로 ','')),'같은 말이 이어지지 않는다');assert(c.every(x=>x.real===x.call.startsWith('진짜로 ')));
 }
 const r=playThrough('solo-riddle-frog',first);assert(r.steps.indexOf('twist')>0);assert(r.seconds<=90,String(r.seconds));
});
test('내 동작 발명과 네 칸 춤: 고른 그대로 이름이 붙고 이 기기에 남길 수 있다',()=>{
 const r=playThrough('solo-make-move',any);assert.match(r.outcome.headline,/^‘.+ .+’ 발명 완성!$/);
 const want=['star','clap','star','wave'];const d=playThrough('solo-make-dance',()=>want.shift()!);assert.equal(d.outcome.metrics['내 춤'],'별 → 손뼉 → 별 → 손 흔들기');
 const v:Invention={posture:'small',motion:'hop',speed:'quick',front:'번개',back:'춤'},code=moveCode(v);
 assert.deepEqual(readMade(code),{kind:'move',code,name:'번개 춤',invention:v});
 for(const bad of ['move:small-hop-quick-번개-<b>','move:small','dance:clap-clap-clap','dance:clap-star-clap-x','x:y','__proto__'])assert.equal(readMade(bad),null,bad);
 let book=EMPTY_BOOK;
 for(const f of FRONT_WORDS)for(const b of BACK_WORDS.slice(0,2))book=addMade(book,moveCode({...v,front:f,back:b}));
 assert.equal(book.made.length,MADE_MAX);book=addMade(addMade(book,danceCode(MOVE_CARDS.slice(0,4))),code);assert.equal(book.made[0],code);assert(book.made[1].startsWith('dance:'));
 assert.deepEqual(parseBook(JSON.parse(JSON.stringify(book))).made,book.made);assert.deepEqual(parseBook({made:['x',3,null,code,code]}).made,[code]);assert.deepEqual(parseBook({cards:{}}).made,[],'전에 저장한 도감도 열린다');
});
test('발명한 동작은 모두 그림틀 안에서 움직이고 숫자가 온전하다',()=>{
 for(const p of POSTURES)for(const m of MOTIONS){
  const k=mixMove(p.id,m.id);assert.notDeepEqual(k.a,k.b);
  for(const pose of [k.a,k.b])for(const [x,y] of Object.values(pose) as [number,number][])assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=-30&&x<=130&&y>=-46&&y<=116,`${p.id} ${m.id} ${x},${y}`);
 }
 assert(SPEEDS.every((s,i)=>i===0||s.pace<SPEEDS[i-1].pace));
});
