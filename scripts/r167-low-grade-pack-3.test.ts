import test from 'node:test';
import assert from 'node:assert/strict';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {LOW_PLAYS,LOW_PLAY_BY_ID,lowPlayMinutes,lowPlayNeedsGear,lowPlaySeconds} from '../src/domain/lowPlays';
import {LOW_TIMES,lowTimeFor,lowTimePlays} from '../src/domain/lowTimes';
import {CARDS_PER_SHEET,HOME_CARDS,homeCardSheets} from '../src/domain/lowHomeCards';
import {KID_MOVES} from '../src/presentation/components/low/kidPoses';
import {lessonStages} from '../src/domain/lessonStage';
import {activityGroup} from '../src/domain/activityGroups';
import {routeTitle} from '../src/domain/routeTitles';
import {CLASSROOM_SPACE,DEFAULT_TODAY,buildTodayPlan} from '../src/domain/todayLesson';

const pack=(id:string)=>LOW_PLAYS.filter(p=>p.pack===id),game=(id:string)=>AVAILABLE_GAMES.find(g=>g.type===id)!;

test('습관·계절·마음 놀이는 모두 준비물 없이 교실에서, 앉아서도 할 수 있다',()=>{
 for(const p of [...pack('habit'),...pack('season'),...pack('calm')]){assert(!lowPlayNeedsGear(p),p.id);assert(p.spaces.includes('교실'),p.id);assert(p.seated.length>5,p.id);}
});
test('마음 가라앉히기: 2분 안에 끝나고 숨을 참게 하지 않으며, 정리운동으로만 나온다',()=>{
 for(const p of pack('calm')){
  assert(p.calm);assert(lowPlaySeconds(p)<=120,`${p.id} ${lowPlaySeconds(p)}초`);assert.equal(lowPlayMinutes(p),2);
  assert.deepEqual(lessonStages(game(p.id)),['cooldown'],p.id);
  assert.doesNotMatch([p.goal,...p.rules,...p.steps.flatMap(s=>[s.cue,s.say]),p.easy,p.hard].join(' '),/숨을 참|참아|멈추고 숨/,p.id);
  assert(['breathe','sleep','selfHug','grow'].includes(p.steps[p.steps.length-1].move),`${p.id} 쉬면서 끝난다`);
 }
 const grade='1~2학년' as const,cool=new Set(Array.from({length:60},(_,i)=>buildTodayPlan({...DEFAULT_TODAY,grade,space:CLASSROOM_SPACE},i).stages.find(s=>s.kind==='cooldown')!.gameId));
 assert(pack('calm').some(p=>cool.has(p.id)),'1~2학년 수업의 정리운동에도 나온다');
});
test('습관 놀이: 안전 묶음으로 보이고, 길 건너기는 멈추기 → 살피기 → 차 확인 → 건너기 차례다',()=>{
 for(const p of pack('habit')){assert.equal(activityGroup(game(p.id)).id,'safety',p.id);if(p.wrong)assert.deepEqual(lessonStages(game(p.id)),['warmup'],'물방울이 틀리는 놀이는 짧게 여는 놀이로만 권한다');else assert(!lessonStages(game(p.id)).includes('warmup'),p.id);}
 const cues=LOW_PLAY_BY_ID.get('low-habit-crossing')!.steps.map(s=>s.cue);
 assert.deepEqual(cues.slice(0,5),['먼저 멈춰요','양쪽을 봐요','손을 들어요','차가 멈췄나요?','걸어서 건너요']);
 assert.match(LOW_PLAY_BY_ID.get('low-habit-crossing')!.safety[0],/어른과 함께/);assert.match(LOW_PLAY_BY_ID.get('low-habit-stairs')!.safety[0],/제자리/);
});
test('때에 맞는 놀이: 여섯 묶음이 있는 놀이 네 가지를 겹치지 않게 보여 주고, 날짜에 맞는 묶음이 먼저 열린다',()=>{
 assert.equal(LOW_TIMES.length,6);
 for(const t of LOW_TIMES){const plays=lowTimePlays(t);assert(plays.every(Boolean),t.id);assert.equal(new Set(t.plays).size,4,t.id);}
 for(const p of pack('season'))assert(LOW_TIMES.some(t=>t.plays.includes(p.id)),`${p.id}는 알맞은 때에 나온다`);
 const at=(m:number,d=20)=>lowTimeFor(new Date(2026,m-1,d)).id;
 assert.deepEqual(Array.from({length:12},(_,i)=>at(i+1)),['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter']);
 assert.equal(at(3,2),'first-week');assert.equal(at(3,14),'first-week');assert.equal(at(3,15),'spring');
});
test('집에서 한 가지: 준비물 없이, 혼자 하는 방법과 안전이 있고, 순위나 숙제 말을 쓰지 않는다',()=>{
 assert.equal(HOME_CARDS.length,12);assert.equal(new Set(HOME_CARDS.map(c=>c.id)).size,12);assert.equal(new Set(HOME_CARDS.map(c=>c.name)).size,12);
 for(const c of HOME_CARDS){
  assert(KID_MOVES[c.move],c.move);for(const s of c.steps)assert(s.length<=20,s);assert(c.alone.length>5&&c.safety.length>5,c.id);
  assert.doesNotMatch([c.name,...c.steps,c.alone].join(' '),/이긴|이기|점수|숙제|검사|엄마|아빠|준비물/,c.id);
 }
});
test('집에서 한 가지: 네 장씩 한 쪽에 담고, 같은 카드로도 한 쪽을 채운다',()=>{
 const ids=HOME_CARDS.map(c=>c.id);
 assert.deepEqual(homeCardSheets([],false),[]);assert.deepEqual(homeCardSheets(ids.slice(0,5),false).map(s=>s.length),[4,1]);
 assert.deepEqual(homeCardSheets(['없는 카드'],true),[]);
 const same=homeCardSheets(ids.slice(0,2),true);assert.equal(same.length,2);assert(same.every(s=>s.length===CARDS_PER_SHEET&&s.every(c=>c===s[0])));
 assert.match(routeTitle('/hub/low/home'),/^집에서 한 가지 카드/);
});
