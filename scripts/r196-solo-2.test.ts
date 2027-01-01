import test from 'node:test';
import assert from 'node:assert/strict';
import {TALES} from '../src/domain/solo/tales';
import {GROW_STAGES,daysToNext,growStage} from '../src/domain/solo/growth';
import {SOLO_PLAYS} from '../src/domain/solo/index';
import {SOLO_PLAYS_2} from '../src/domain/solo/plays';
import {buttonWith,playThrough} from './solo-player-for-test';

test('2차 묶음은 모험 넷과 기록 도전 셋이다',()=>{
 assert.deepEqual(SOLO_PLAYS_2.map(p=>p.kind),['tale','tale','tale','tale','record','record','record']);
 assert.deepEqual(SOLO_PLAYS.filter(p=>p.kind==='tale').map(p=>p.id).sort(),Object.keys(TALES).sort());
});
test('새 모험 넷: 끝까지 가고, 갑자기 멈추는 일이 있고, 판마다 이야기가 달라진다',()=>{
 for(const p of SOLO_PLAYS_2.filter(x=>x.kind==='tale')){
  const ends=new Set<string>();
  for(let i=0;i<10;i++){const r=playThrough(p.id,(_,items)=>items[Math.floor(Math.random()*items.length)].id);ends.add(r.outcome.headline);assert(r.steps.includes('alarm'),p.id);assert(r.seconds>=35&&r.seconds<=150,`${p.id} ${r.seconds}`);}
  assert(ends.size>=2,p.id);
 }
 assert.equal(new Set(Object.values(TALES).flatMap(t=>Object.values(t.endings).map(e=>e.title))).size,Object.values(TALES).reduce((n,t)=>n+Object.keys(t.endings).length,0),'결말은 모두 다르다');
});
test('종이컵 탑: 30초씩 두 번, 누른 층수 가운데 높은 쪽을 말한다',()=>{
 let want=4;
 const r=playThrough('solo-record-cups',()=>null,seen=>{
  if(seen.step==='ready')return buttonWith(seen,'data-tower-start');
  if(seen.step!=='count')return null;
  if(want>0){want--;return buttonWith(seen,'data-tower-more');}
  want=7;return buttonWith(seen,'data-tower-save');
 });
 assert.match(r.outcome.headline,/7층/);assert.deepEqual({...r.outcome.metrics},{'한쪽 발':'4층','반대쪽 발':'7층'});assert(r.seconds>=60);
});
test('손등 위 지우개: 떨어뜨린 횟수로만 견주고, 너무 이른 누름은 세지 않는다',()=>{
 let from=0;const answers=['0','2'];
 const r=playThrough('solo-record-eraser',()=>{from=0;return answers.shift()!;},seen=>{
  if(seen.step==='ready')return buttonWith(seen,'data-lap-start');
  if(seen.step==='walk'){from||=seen.ms;return seen.ms-from<1000||seen.ms-from>12_000?buttonWith(seen,'data-lap-end'):null;}
  return null;
 });
 assert.match(String(r.outcome.metrics['한쪽 손등']),/^0번 떨어뜨림 · 1[23]초$/);assert.match(String(r.outcome.note),/2번 떨어뜨리기/);assert(r.seconds>=24);
});
test('종이 한 장 착지: 잡는 방법을 고르고 다섯 번',()=>{
 const r=playThrough('solo-record-paper',seen=>seen.step==='level'?'one':'yes');assert.match(r.outcome.headline,/한 손으로.*5번 가운데 5번/);
});
test('물방울 키우기: 논 날만큼 자라고, 줄어들지 않고, 하루에 여러 판 해도 하루다',()=>{
 assert.equal(GROW_STAGES[0].days,0);assert(GROW_STAGES.every((s,i)=>i===0||s.days>GROW_STAGES[i-1].days&&s.size>=GROW_STAGES[i-1].size));
 assert.equal(new Set(GROW_STAGES.map(s=>s.name)).size,GROW_STAGES.length);
 assert.equal(growStage(0).name,'잠든 방울');assert.equal(growStage(5).days,4);assert.equal(growStage(999).name,'임금 방울');
 assert.equal(daysToNext(0),1);assert.equal(daysToNext(5),1);assert.equal(daysToNext(30),null);
});
