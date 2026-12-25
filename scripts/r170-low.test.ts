import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {readFileSync} from 'node:fs';
import {renderHtml,textOf} from './render-for-test';
import {LOW_PLAYS,lowPlayNeedsGear} from '../src/domain/lowPlays';
import {drawUndone} from '../src/application/doneActivities';
import {EMPTY_GROUND,loadLowGround,parseLowGround,returnedCard,saveLowGround,type OpenedCard} from '../src/application/lowGroundSession';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const store=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);},key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;},clear:()=>m.clear()};};
const local=store(),session=store();
for(const [name,value] of [['localStorage',local],['sessionStorage',session]] as const)Object.defineProperty(globalThis,name,{value,configurable:true});
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});
beforeEach(()=>{local.clear();session.clear();});
const page=async()=>{
 const {LowPlayground}=await import('../src/presentation/LowPlayground'),{BackgroundMusicProvider}=await import('../src/application/BackgroundMusicContext');
 return renderHtml(React.createElement(BackgroundMusicProvider,null,React.createElement(LowPlayground)),'/hub/low');
};
const cards=(html:string)=>[...html.matchAll(/ data-low-card="([^"]+)"/g)].map(m=>m[1]);
const packCards=(html:string,pack:string)=>cards(html.slice(html.indexOf(`data-pack="${pack}"`)).split('</section>')[0]);

test('놀이터 위에는 고르기 단추가 딱 세 개이고, 처음에는 카드 63장과 묶음 순서가 예전 그대로다',async()=>{
 const html=await page(),group=html.slice(html.indexOf('low-ground-choose')).split('</div>')[0];
 assert.equal(group.match(/<button/g)!.length,3);
 for(const label of ['준비물 없이','안 해 본 놀이 먼저','하나 뽑아 주기'])assert(textOf(group).includes(label),label);
 assert.equal(cards(html).length,63);assert.deepEqual(cards(html).slice(0,LOW_PLAYS.length),LOW_PLAYS.map(p=>p.id));
 assert.equal(html.match(/aria-pressed="false" data-low-ground/g)!.length,2);
 assert(!html.includes('data-low-done')&&!html.includes('data-low-picked'));
});

test('준비물 없이: 물건이 필요한 놀이는 빠지고, 빈 묶음에는 까닭과 되돌리는 단추가 있다',async()=>{
 saveLowGround({noGear:true});const html=await page(),shown=new Set(cards(html));
 for(const p of LOW_PLAYS)assert.equal(shown.has(p.id),!lowPlayNeedsGear(p),p.id);
 assert(!shown.has('magic_scarf')&&shown.has('seed_sprout'));
 const ball=html.slice(html.indexOf('data-pack="ball"')).split('</section>')[0];
 assert.match(textOf(ball),/0가지.*모두 준비물이 있어야 해요\. 준비물 있는 놀이도 보기/);
 assert.match(html,/href="[^"]*#ball"/);
});

test('우리 반이 했거나 선생님이 표시한 놀이에 해 봤어요 도장이 찍히고, 안 해 본 놀이가 묶음 안에서 앞에 온다',async()=>{
 const [a,b,c]=LOW_PLAYS.filter(p=>p.pack==='animal').map(p=>p.id);
 local.setItem('physical_class_progress_v1',JSON.stringify({version:2,plays:[{id:a,at:Date.now()}],votes:[],reasons:[]}));
 local.setItem('physical_done_activities_v1',JSON.stringify({[b]:true}));
 let html=await page();
 for(const id of [a,b]){const card=html.slice(html.indexOf(` data-low-card="${id}"`)).split('</a>')[0];assert.match(textOf(card),/해 봤어요/);}
 assert.doesNotMatch(html.slice(html.indexOf(` data-low-card="${c}"`)).split('</a>')[0],/해 봤어요/);
 assert.deepEqual(packCards(html,'animal').slice(0,3),[a,b,c]);
 saveLowGround({undoneFirst:true});html=await page();
 assert.equal(packCards(html,'animal')[0],c);assert.deepEqual(packCards(html,'animal').slice(-2),[a,b]);
 assert.equal(cards(html).length,63);assert.match(textOf(html),/안 해 본 놀이 61가지를 앞에 두었어요/);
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
});

test('놀이 끝 화면: 저학년 놀이터로 가는 단추는 이름도 저학년 놀이터로이고, 연 카드를 함께 알려 준다',()=>{
 const play=read('src/presentation/GamePlayPage.tsx');
 // round 177: 선생님 화면은 어디서 열었든 돌아갈 곳의 이름(returnLabel)을 그대로 쓴다('저학년 놀이터로'·'활동 목록으로').
 assert.match(play,/\{teacherView \? returnLabel : soloMode \? '활동 목록으로' : guidedRequested \? '모둠으로' : '홈으로'\}/);assert.match(play,/returnLabel = hubPath === '\/hub\/low' \? '저학년 놀이터로' : backLabel;/);
 assert.match(play,/navigate\(hubPath, hubPath === '\/hub\/low' \? \{ state: \{ lowCard: gameType \} \} : undefined\)/);
});
