import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {readFileSync} from 'node:fs';
import {renderHtml,textOf} from './render-for-test';
import {LOW_PACKS,LOW_PLAYS,lowPlayNeedsGear} from '../src/domain/lowPlays';
import {drawUndone} from '../src/application/doneActivities';
import {EMPTY_GROUND,loadLowGround,parseLowGround,returnedCard,saveLowGround,type OpenedCard} from '../src/application/lowGroundSession';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);},key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;},clear:()=>m.clear()};};
const local=store(),session=store();
for(const [name,value] of [['localStorage',local],['sessionStorage',session]] as const)Object.defineProperty(globalThis,name,{value,configurable:true});
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
beforeEach(()=>{local.clear();session.clear();});
/** 한 번에 한 묶음만 보인다(처음에는 '때에 맞는 놀이'). hash로 묶음을 골라 연다. */
const page=async(hash='')=>{
 const {LowPlayground}=await import('../src/presentation/LowPlayground'),{BackgroundMusicProvider}=await import('../src/application/BackgroundMusicContext');
 return renderHtml(React.createElement(BackgroundMusicProvider,null,React.createElement(LowPlayground)),`/hub/low${hash}`);
};
const GROUPS=[...LOW_PACKS.map(p=>p.id),'expression'];
/** 모든 묶음을 하나씩 열어 이어 붙인 것. */
const everyGroup=async()=>(await Promise.all(GROUPS.map(id=>page(`#${id}`)))).join('');
const cards=(html:string)=>[...html.matchAll(/ data-low-card="([^"]+)"/g)].map(m=>m[1]);
const packCards=(html:string,pack:string)=>cards(html.slice(html.indexOf(`data-pack="${pack}"`)).split('</section>')[0]);

test('놀이터 위에는 고르기 단추가 딱 세 개이고, 처음에는 때에 맞는 놀이만 보인다. 묶음을 열면 78장이 모두 있다',async()=>{
 const html=await page(),group=html.slice(html.indexOf('low-ground-choose')).split('</div>')[0];
 assert.equal(group.match(/<button/g)!.length,3);
 for(const label of ['준비물 없이','안 해 본 놀이 먼저','하나 뽑아 주기'])assert(textOf(group).includes(label),label);
 // 70장을 한 줄로 늘어놓지 않는다: 처음에는 지금 달에 맞는 네 장뿐이고, 묶음 단추는 때 하나와 묶음 열하나다.
 assert.equal(cards(html).length,0);assert.equal(html.match(/ data-low-time-card=/g)!.length,4);assert.equal(html.match(/ data-low-group=/g)!.length,12);
 assert.match(html,/aria-current="true" data-low-group="now"/);assert.equal(html.match(/aria-current="true" data-low-group/g)!.length,1);
 const all=cards(await everyGroup());assert.equal(all.length,78);assert.deepEqual(all.slice(0,LOW_PLAYS.length),LOW_PLAYS.map(p=>p.id));
 // 다른 화면의 바로 가기(/hub/low#ball)는 그 묶음만 열고, 모르는 묶음이면 처음 모습이다.
 assert.deepEqual(cards(await page('#ball')),LOW_PLAYS.filter(p=>p.pack==='ball').map(p=>p.id));assert.match(await page('#nope'),/aria-current="true" data-low-group="now"/);
 assert.equal(html.match(/aria-pressed="false" data-low-ground/g)!.length,2);
 assert(!html.includes('data-low-done')&&!html.includes('data-low-picked'));
});

test('준비물 없이: 물건이 필요한 놀이는 빠지고, 빈 묶음에는 까닭과 되돌리는 단추가 있다',async()=>{
 saveLowGround({noGear:true});const html=await everyGroup(),shown=new Set(cards(html));
 for(const p of LOW_PLAYS)assert.equal(shown.has(p.id),!lowPlayNeedsGear(p),p.id);
 assert(!shown.has('magic_scarf')&&shown.has('seed_sprout'));
 const ball=html.slice(html.indexOf('data-pack="ball"')).split('</section>')[0];
 assert.match(textOf(ball),/0가지.*모두 준비물이 있어야 해요\. 준비물 있는 놀이도 보기/);
});

test('우리 반이 했거나 선생님이 표시한 놀이에 해 봤어요 도장이 찍히고, 안 해 본 놀이가 묶음 안에서 앞에 온다',async()=>{
 const [a,b,c]=LOW_PLAYS.filter(p=>p.pack==='animal').map(p=>p.id);
 local.setItem('physical_class_progress_v1',JSON.stringify({version:2,plays:[{id:a,at:Date.now()}],votes:[],reasons:[]}));
 local.setItem('physical_done_activities_v1',JSON.stringify({[b]:true}));
 let html=await page('#animal');
 for(const id of [a,b]){const card=html.slice(html.indexOf(` data-low-card="${id}"`)).split('</a>')[0];assert.match(textOf(card),/해 봤어요/);}
 assert.doesNotMatch(html.slice(html.indexOf(` data-low-card="${c}"`)).split('</a>')[0],/해 봤어요/);
 assert.deepEqual(packCards(html,'animal').slice(0,3),[a,b,c]);
 saveLowGround({undoneFirst:true});html=await page('#animal');
 assert.equal(packCards(html,'animal')[0],c);assert.deepEqual(packCards(html,'animal').slice(-2),[a,b]);
 assert.match(textOf(html),/안 해 본 놀이 76가지를 앞에 두었어요/);
});

test('하나 뽑기: 안 해 본 것 가운데서 뽑고, 모두 해 봤으면 그 가운데서 뽑는다. 활동 고르기와 같은 함수를 쓴다',()=>{
 const list=['a','b','c'];
 for(const r of [0,.4,.99])assert.equal(drawUndone(list,x=>x!=='b',()=>r),'b');
 assert.equal(drawUndone(list,()=>true,()=>.99),'c');assert.equal(drawUndone([],()=>true),undefined);
 for(const file of ['ActivityLibrary','LowPlayground'])assert.match(read(`src/presentation/${file}.tsx`),/drawUndone\(others\.length\?others:/);
});

test('고른 것은 이 탭에만 남고, 깨진 값은 처음 상태로 읽는다',()=>{
 for(const bad of [null,'x',[],{noGear:'yes',picked:'<b>',opened:{id:'a',from:'nowhere',key:'k'}}])assert.deepEqual(parseLowGround(bad),EMPTY_GROUND);
 saveLowGround({noGear:true});saveLowGround({picked:'low-calm-hug'});
 assert.deepEqual(loadLowGround(),{...EMPTY_GROUND,noGear:true,picked:'low-calm-hug'});assert.equal(local.length,0);
});

test('놀이에서 돌아오면 연 카드를 알고, 새로 들어오면 맨 위부터 보여 준다',async()=>{
 const opened:OpenedCard={id:'low-calm-hug',from:'time:winter',key:'k1'};
 assert.equal(returnedCard(opened,{key:'k2',state:{lowCard:'low-calm-hug'}},false),opened);
 assert.deepEqual(returnedCard(opened,{key:'k2',state:{lowCard:'low-street-tail'}},false),{id:'low-street-tail',from:'pack',key:'k2'});
 assert.equal(returnedCard(opened,{key:'k1',state:null},true),opened);
 // 단추로 돌아온 화면에서 다른 카드를 열고 뒤로 오면, 방문에 남은 예전 카드가 아니라 방금 연 카드다.
 assert.equal(returnedCard(opened,{key:'k1',state:{lowCard:'low-street-tail'}},true),opened);
 assert.equal(returnedCard(opened,{key:'k9',state:null},false),null);assert.equal(returnedCard(null,{key:'k1',state:{lowCard:'"]'}},true),null);
 // 다른 때를 골라 연 카드면 그 때가 다시 열린다.
 saveLowGround({opened:{id:'low-season-cheer',from:'time:sports-day',key:'default'}});
 assert.match(await page(),/data-low-time="sports-day"/);
 // 묶음에서 연 카드면 그 묶음이 열려 있다(표현 놀이도).
 for(const [id,group] of [['low-calm-hug',LOW_PLAYS.find(p=>p.id==='low-calm-hug')!.pack],['seed_sprout','expression']]){
  saveLowGround({opened:{id,from:'pack',key:'default'}});const html=await page();
  assert(html.includes(`aria-current="true" data-low-group="${group}"`),id);assert(cards(html).includes(id),id);
 }
});

test('놀이 끝 화면: 저학년 놀이터로 가는 단추는 이름도 저학년 놀이터로이고, 연 카드를 함께 알려 준다',()=>{
 const play=read('src/presentation/GamePlayPage.tsx');
 // round 177: 선생님 화면은 어디서 열었든 돌아갈 곳의 이름(returnLabel)을 그대로 쓴다('저학년 놀이터로'·'활동 목록으로').
 assert.match(play,/\{teacherView \? returnLabel : soloMode \? '활동 목록으로' : guidedRequested \? '모둠으로' : '홈으로'\}/);assert.match(play,/returnLabel = hubPath === '\/hub\/low' \? '저학년 놀이터로' : hubPath === '\/hub\/courses' \? '단계별 활동으로' : backLabel;/);
 assert.match(play,/navigate\(hubPath, hubPath === '\/hub\/low' \? \{ state: \{ lowCard: gameType \} \} : undefined\)/);
});
