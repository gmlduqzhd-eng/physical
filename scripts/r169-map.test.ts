import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {QUEST_MAP_IDS,cueSpot,questMapView} from '../src/domain/questMap';
import {QUEST_IDS,isQuestId,makeQuestRound,safeRoute,type QuestId,type QuestSettings} from '../src/domain/movementQuests';
import {closedIsland} from '../src/domain/extendedMovementQuests';
import {MERGED_MOVEMENT_IDS,makeMergedMovementRound} from '../src/domain/mergedMovementVariants';
import {CLASSIC_LADDER,ladderTop} from '../src/domain/phonePlayClassicsMode';
import {phoneRoundCues} from '../src/domain/phonePlayProgression';
import {PHONE_PLAY_BY_ID} from '../src/domain/phonePlayCatalog';
import {moveFigures} from '../src/domain/moveFigures';
import {renderHtml} from './render-for-test';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const quest=read('src/presentation/components/minigames/common/MovementQuest.tsx'),questCss=read('src/presentation/components/minigames/common/MovementQuest.css');
const klass=read('src/presentation/components/minigames/common/PhonePlayClass.tsx'),phoneCss=read('src/presentation/components/minigames/common/PhonePlay.css');
const settings=(rest:Partial<QuestSettings>={}):QuestSettings=>({seated:false,gentle:true,practice:false,players:4,seed:3,...rest});
const at=(view:ReturnType<typeof questMapView>,state:string)=>view!.cells.filter(c=>c.state===state).map(c=>c.n);

test('막힌 길 피해 가기: 출발 전부터 마지막 신호까지 지도에 지금 칸 하나와 막힌 칸 하나가 있다',()=>{
 for(const round of [0,1,2])for(const seated of [false,true])for(const choice of makeQuestRound('zigzag',round,settings()).choices){
  const base=makeQuestRound('zigzag',round,settings());if(!safeRoute(choice.path!,base.blocked!))continue;
  const plan=makeQuestRound('zigzag',round,settings({seated}),choice.id);
  for(let i=-1;i<plan.cues.length;i++){
   const v=questMapView('zigzag',round,plan,i)!;
   assert.equal(v.cells.length,9);assert.equal(at(v,'now').length,1);assert.deepEqual(at(v,'blocked'),[plan.blocked!+1]);
   assert.equal(v.now,i<0?7:Number(plan.cues[i][0]),'지도의 지금 칸은 큰 글씨의 번호와 같다');
   assert.match(v.cells[plan.blocked!].word,/막힘/,'색만으로 알리지 않는다');assert.match(v.label,new RegExp(`${plan.blocked!+1}번은 막혔어요`));
   for(const c of v.cells)if(c.state==='now'||c.state==='done'||c.state==='path')assert.ok(c.word,`${c.n}번에 말이 없다`);
  }
 }
});

test('지나온 칸은 앞 신호까지만 표시하고, 읽기 도구 문장은 신호가 바뀔 때만 바뀐다',()=>{
 const plan=makeQuestRound('zigzag',0,settings(),'upper');
 const third=questMapView('zigzag',0,plan,2)!;
 assert.deepEqual(at(third,'done'),[4,7]);assert.deepEqual(at(third,'path'),[2,3]);assert.deepEqual(at(third,'plain'),[6,8,9]);
 assert.equal(third.cells[2].word,'도착');assert.equal(third.cells[6].word,'✓ 출발');
 assert.equal(third.label,'바닥 지도. 지금 1번이에요. 5번은 막혔어요. 지나온 곳 7번, 4번');
 const labels=plan.cues.map((_,i)=>questMapView('zigzag',0,plan,i)!.label);assert.equal(new Set(labels).size,labels.length);
 assert.doesNotMatch(labels.join(),/초/,'남은 시간은 지도 문장에 넣지 않는다');
});

test('서로 다른 섬에 서기: 규칙에 적힌 닫힌 섬(×)이 하는 중 지도에 실제로 보인다',()=>{
 for(const round of [0,1,2])for(const practice of [true,false])for(const choice of ['easy','challenge']){
  const plan=makeQuestRound('space-occupier',round,settings({practice}),choice);
  assert.match(plan.goal,new RegExp(`^${closedIsland(round)}번 섬을 피해`));
  for(let i=-1;i<plan.cues.length;i++){
   const v=questMapView('space-occupier',round,plan,i)!;assert.deepEqual(at(v,'blocked'),[closedIsland(round)]);
   const m=/→ (\d)번 섬/.exec(plan.cues[i]??'');assert.equal(v.now,m?Number(m[1]):undefined);
   assert.equal(v.spot,m?`${m[1]}번 섬`:undefined);assert.equal(v.cells[closedIsland(round)-1].word,`${closedIsland(round)}번 닫힘`);
  }
 }
 assert.equal(cueSpot('2번 친구 → 5번 섬으로 걷기'),5);assert.equal(cueSpot('각자 출발점으로 돌아오기'),undefined);
});

test('신호가 바닥 번호로 나오는 신체 미션은 모두 지도가 있고, 나머지와 다른 놀이 방법에는 붙지 않는다',()=>{
 for(const id of QUEST_MAP_IDS)assert.ok(isQuestId(id),id);
 for(const id of QUEST_IDS){
  const plan=makeQuestRound(id as QuestId,0,settings()),numbered=plan.cues.some(c=>/^\d번( 섬| 표식|$)|\d번 섬/.test(c));
  assert.equal(!!questMapView(id,0,plan,0),numbered,`${id}: ${plan.cues[0]}`);
 }
 for(const id of MERGED_MOVEMENT_IDS)assert.equal(questMapView('zigzag',0,makeMergedMovementRound(id,0,settings()),0,true),null);
});

test('진행 화면: 지도는 카운트다운·하는 중·일시정지에 모두 나오고, 알림 칸 안에는 1초마다 바뀌는 글이 없다',()=>{
 assert.match(quest,/const map=focus&&phase!=='preview'\?questMapView\(/);
 const main=quest.slice(quest.indexOf('<div className="mq-focus-main"'),quest.indexOf('{map&&<LiveMap'));
 assert.match(main,/^<div className="mq-focus-main" role="status" aria-live=/);
 assert.doesNotMatch(main,/초 남음/);assert.match(main,/className="mq-focus-count" aria-hidden="true"/);
 assert.match(quest,/className="mq-live-map" role="img" aria-label=\{map\.label\}/);
 assert.equal((quest.match(/<LiveMap /g)||[]).length,1);
});

test('넓은 화면: 신호 칸이 760px로 묶이지 않고, 지도가 신호와 나란히 놓인다',()=>{
 assert.match(questCss,/@media \(min-width:820px\),\(min-width:600px\) and \(max-height:499px\)\{\s*\.movement-quest\[data-focus\]\{max-width:min\(100%,1880px\)/);
 assert.match(questCss,/\.mq-focus-signal\[data-with-map\]\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
 assert.match(questCss,/\.mq-live-cells small\{font-size:max\(14px,/);
 assert.doesNotMatch(questCss.slice(questCss.indexOf('r169')),/animation:/,'지도에는 움직이는 효과를 넣지 않는다');
});

test('진화 산책 사다리: 네 단계 모두 자세 그림이 있고, 지금 단계 하나를 글과 테두리로 표시한다',()=>{
 for(const step of CLASSIC_LADDER)assert.equal(moveFigures(`${step.name}: ${step.pose}`).length,1,step.name);
 assert.match(klass,/<MoveFigures text=\{`\$\{step\.name\}: \$\{step\.pose\}`\}/);
 assert.match(klass,/aria-current=\{i===now\?'step':undefined\}/);
 assert.match(phoneCss,/\.phone-play \.pc-ladder li\{[^}]*font-size:max\(calc\(14px\/var\(--pc-fit,1\)\),min\(2\.7vh,2vw\)\)/,'칸을 줄여도 14px, 1080px 높이에서는 24px 이상');
 assert.ok(1080*.027>=24);
 // 기기 1대(혼자 포함): 과제마다 나오는 자세가 모두 사다리 안에 있다.
 const play=PHONE_PLAY_BY_ID.get('phone-play-104')!;
 for(const level of ['쉬운 방법','기본 방법','추가 도전'])for(const round of [0,1,2])for(const cue of phoneRoundCues(play,round,level)){
  const i=CLASSIC_LADDER.findIndex(s=>cue.startsWith(s.name+':'));assert.ok(i>=0&&i<=ladderTop(round,level==='쉬운 방법'),`${level} ${round} ${cue}`);
 }
});

test('진화 산책 사다리를 그려 보면 단계 수와 표시가 맞고, 앉아서 할 때는 서서 걷는 그림이 빠진다',async()=>{
 const {EvolutionLadder}=await import('../src/presentation/components/minigames/common/PhonePlayClass');
 const html=await renderHtml(createElement(EvolutionLadder,{top:2}));
 assert.equal((html.match(/<li[ >]/g)||[]).length,3);assert.equal((html.match(/data-move-figures="1"/g)||[]).length,3);
 assert.equal((html.match(/aria-current="step"/g)||[]).length,1);assert.match(html,/3\. 닭<\/b>[^]*★ 이번 목표/);
 assert.doesNotMatch(await renderHtml(createElement(EvolutionLadder,{top:2,figures:false})),/data-move-figures/);
});

test('TV 모드의 준비물 없는 놀이 시작 화면은 1.3배 확대와 겹치지 않아 화면 밖으로 나가지 않는다',()=>{
 assert.match(phoneCss,/html\[data-tv-mode="on"\] \.phone-play\[data-phase="intro"\]:not\(\.phone-class\)\{width:min\(90vw,1600px\);margin-top:16px;zoom:1\}/);
});
