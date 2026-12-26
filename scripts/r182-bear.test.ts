/**
 * round 182 '자는 곰'(1~2학년): 곰이 자면 살금살금 걷고, 뒤척이면 더 조심하고, 깨면 얼음.
 * 언제 깰지는 씨앗으로 정해지고 판마다 다르다. 깨는 간격에는 최소·최대가 있다. 아이를 빼는 규칙이 없다. 1~2학년 놀이로 등록돼 있다.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BEAR_AWAKE,BEAR_DRIFT,BEAR_FAKES,BEAR_NAP_GAP,BEAR_RUN_MAX,BEAR_SLEEP,BEAR_STIR,BEAR_WAKES,BEAR_WAKE_GAP,bearRun} from '../src/domain/lowBear';
import {LOW_GAME_DEFS,LOW_PLAYS,LOW_PLAY_BY_ID,isFreezeStep,lowLessonMeta,lowPlayMinutes,lowPlayNeedsGear,lowPlaySeconds,lowWatchSeconds,startsNow} from '../src/domain/lowPlays';
import {lowRun,lowRunLength,lowRunSeconds} from '../src/domain/lowRun';
import {LOW_DESKS,atSeat,desksStay} from '../src/domain/lowDesks';
import {START_FRAME_ALT,START_LINE_MAX,START_PICTURES} from '../src/domain/startPictures';
import {seatedText,spokenStep} from '../src/domain/lowWords';
import {AVAILABLE_GAMES} from '../src/domain/gamesData';
import {matchesActivitySearch} from '../src/domain/activitySearch';
import {CLASSROOM_SPACE,DEFAULT_TODAY,buildTodayPlan} from '../src/domain/todayLesson';
import {finishLine} from '../src/presentation/activityDetail';

const ID='low-animal-bear',BEAR=LOW_PLAY_BY_ID.get(ID)!,SEEDS=400;
const read=(f:string)=>readFileSync(new URL(`../${f}`,import.meta.url),'utf8');
const shape=(run:ReturnType<typeof bearRun>)=>run.map(s=>`${s.bear}${s.seconds}`).join(' ');
/** 다시 잠든 때부터 다음에 깰 때까지(초)와, 그 사이에 뒤척인 횟수. */
const gaps=(run:ReturnType<typeof bearRun>)=>{const out:{seconds:number;stirs:number}[]=[];let seconds=0,stirs=0;for(const s of run){if(s.bear==='awake'){out.push({seconds,stirs});seconds=0;stirs=0;}else{seconds+=s.seconds;if(s.bear==='stir')stirs++;}}return out;};

test('놀이 자료: 잠·뒤척임·깸 세 동작, 준비물 없이 교실과 체육관에서 하는 한 판 2~3분짜리',()=>{
 assert.ok(BEAR&&BEAR.bear&&!BEAR.mix&&!BEAR.calm);
 assert.deepEqual(BEAR.steps.map(s=>s.bear),['sleep','stir','awake']);
 assert.deepEqual(BEAR.steps.map(isFreezeStep),[false,false,true]);assert.deepEqual(BEAR.steps.map(startsNow),[false,true,true]);
 assert.equal(lowPlayNeedsGear(BEAR),false);assert.deepEqual(BEAR.spaces,['교실','체육관']);
 const sec=lowPlaySeconds(BEAR);assert.ok(sec>=120&&sec<=180,`한 판 ${sec}초`);
 // 설명 1분을 더해도, 두 판을 해도 10분 안쪽 토막이다(천천히 하기로도).
 assert.ok(lowPlayMinutes(BEAR)<=5);assert.ok((sec+BEAR_DRIFT)*2+60<=600);assert.ok((sec+BEAR_DRIFT)*1.5*2+60<=600);
 // 곰은 그림 글자뿐이다: 새 그림 동작을 만들지 않는다.
 assert.deepEqual(BEAR.steps.map(s=>s.move),['sneak','slowWalk','freeze']);
});

test('깨는 때는 씨앗으로 정해진다: 같은 씨앗이면 같은 판, 씨앗이 다르면 다른 판',()=>{
 const seen=new Set<string>(),first=new Set<number>();
 for(let seed=1;seed<=SEEDS;seed++)for(const round of [0,1]){
  const run=bearRun(BEAR,seed,round);
  assert.deepEqual(bearRun(BEAR,seed,round),run,`씨앗 ${seed}`);assert.deepEqual(lowRun(BEAR,seed,round),run);
  seen.add(`${round}:${shape(run)}`);if(!round)first.add(run[0].seconds+run[1].seconds);
 }
 assert.ok(seen.size>=SEEDS*2*0.98,`서로 다른 판 ${seen.size}`);
 // 처음 깨는 때만 해도 여러 가지다(외울 수 없다).
 assert.ok(first.size>=BEAR_SLEEP.max-BEAR_SLEEP.min,`처음 깨는 때 ${[...first].sort((a,b)=>a-b)}`);
 // 판 수를 주지 않으면 첫 판이다.
 assert.deepEqual(lowRun(BEAR,7),bearRun(BEAR,7,0));
});

test('첫 판: 뒤척인 다음에는 꼭 깬다. 깨는 간격과 한 판 길이가 정해 둔 범위 안이다',()=>{
 assert.deepEqual(BEAR_WAKE_GAP.min,BEAR_SLEEP.min+BEAR_STIR.min);assert.ok(BEAR_WAKE_GAP.min>=8&&BEAR_WAKE_GAP.max<=30);assert.ok(BEAR_STIR.min>=2,'뒤척임은 알아볼 만큼 길다');assert.ok(BEAR_AWAKE>=4);
 const all=new Set<number>();
 for(let seed=1;seed<=SEEDS;seed++){
  const run=bearRun(BEAR,seed,0),why=`씨앗 ${seed}`;
  assert.equal(run.length,BEAR_WAKES*3,why);
  run.forEach((s,i)=>{
   assert.equal(s.bear,(['sleep','stir','awake'] as const)[i%3],why);
   if(s.bear==='sleep'){assert.ok(s.seconds>=BEAR_SLEEP.min&&s.seconds<=BEAR_SLEEP.max,why);assert.equal(!!s.now,i>0,'첫 동작만 그림을 먼저 본다');}
   if(s.bear==='stir')assert.ok(s.seconds>=BEAR_STIR.min&&s.seconds<=BEAR_STIR.max&&s.now,why);
   if(s.bear==='awake'){assert.equal(s.seconds,BEAR_AWAKE,why);assert.ok(isFreezeStep(s));}
   assert.equal(lowWatchSeconds(s)>0,i===0,why);
  });
  const naps=run.filter(s=>s.bear==='sleep').map(s=>s.seconds);
  naps.slice(1).forEach((n,i)=>assert.ok(Math.abs(n-naps[i])>=BEAR_NAP_GAP,`${why}: 자는 시간이 바로 앞과 다르다 ${naps}`));
  for(const g of gaps(run)){assert.equal(g.stirs,1,why);assert.ok(g.seconds>=BEAR_WAKE_GAP.min&&g.seconds<=BEAR_SLEEP.max+BEAR_STIR.max,`${why}: ${g.seconds}초`);all.add(g.seconds);}
  assert.ok(Math.abs(lowRunSeconds(run)-lowPlaySeconds(BEAR))<=BEAR_DRIFT,`${why}: ${lowRunSeconds(run)}초`);
 }
 // 간격이 한두 가지로 몰리지 않는다.
 assert.ok(all.size>=8,`간격 ${[...all].sort((a,b)=>a-b)}`);
});

test('둘째 판부터: 뒤척이기만 하고 다시 자는 속임이 섞인다. 그래도 깨는 간격은 최대를 넘지 않는다',()=>{
 let longest=0;const where=new Set<number>();
 for(let seed=1;seed<=SEEDS;seed++)for(const round of [1,2,5]){
  const run=bearRun(BEAR,seed,round),why=`씨앗 ${seed} ${round+1}번째 판`,g=gaps(run);
  assert.equal(g.length,BEAR_WAKES-1,why);assert.equal(run.at(-1)!.bear,'awake',why);
  assert.equal(g.filter(x=>x.stirs===2).length,BEAR_FAKES,why);assert.equal(g.filter(x=>x.stirs===1).length,BEAR_WAKES-1-BEAR_FAKES,why);
  assert.equal(run.length,(BEAR_WAKES-1)*3+BEAR_FAKES*2,why);assert.ok(run.length<=BEAR_RUN_MAX);
  // 잠 다음은 늘 뒤척임이고, 뒤척임 다음은 깨거나(진짜) 다시 잔다(속임). 깬 다음은 다시 잔다.
  run.forEach((s,i)=>{const next=run[i+1]?.bear;if(s.bear==='sleep')assert.equal(next,'stir',why);if(s.bear==='stir')assert.ok(next==='awake'||next==='sleep',why);if(s.bear==='awake'&&next)assert.equal(next,'sleep',why);});
  for(const x of g){assert.ok(x.seconds>=BEAR_WAKE_GAP.min&&x.seconds<=BEAR_WAKE_GAP.max,`${why}: ${x.seconds}초`);longest=Math.max(longest,x.seconds);}
  g.forEach((x,i)=>{if(x.stirs===2)where.add(i);});
  assert.ok(Math.abs(lowRunSeconds(run)-lowPlaySeconds(BEAR))<=BEAR_DRIFT,`${why}: ${lowRunSeconds(run)}초`);
  assert.deepEqual(bearRun(BEAR,seed,round),bearRun(BEAR,seed,1),'둘째 판부터는 같은 규칙');
  assert.notEqual(shape(run),shape(bearRun(BEAR,seed,0)),why);
 }
 assert.ok(longest>BEAR_SLEEP.max+BEAR_STIR.max,'속임이 끼면 더 오래 기다리는 때가 있다');
 assert.equal(where.size,BEAR_WAKES-1,'속임은 어느 차례에나 올 수 있다');
 assert.equal(lowRunLength(BEAR),BEAR_RUN_MAX);
});

test('탈락이 없다: 움직인 아이를 빼지 않고, 눈을 감고 걷거나 달리게 하지 않는다',()=>{
 const words=[BEAR.name,BEAR.goal,...BEAR.rules,...BEAR.steps.flatMap(s=>[s.cue,s.say]),BEAR.seated,BEAR.easy,BEAR.hard,...BEAR.safety,BEAR.question,lowLessonMeta().find(m=>m.id===ID)!.noDeviceAlternative!,finishLine(AVAILABLE_GAMES.find(g=>g.type===ID)!)].join('\n');
 assert.doesNotMatch(words,/탈락|아웃|빠져|빠지|나가요|쉬는 자리|진 사람|벌칙|잡아|잡혀|눈을 감|뛰어|달려요/);
 assert.match(BEAR.rules.join(' '),/움직였으면 숨 쉬고 다시 해요/);assert.match(BEAR.safety.join(' '),/움직였으면 제자리에서 숨을 한 번 쉬어요/);
 assert.match(BEAR.safety[0],/화면이 보이게 제자리에서 걸어요/);assert.match(BEAR.safety.join(' '),/모둠마다 한 방향으로 돌아요/);assert.match(BEAR.safety.join(' '),/달리지 않아요/);assert.match(BEAR.safety.join(' '),/눈을 뜨고/);assert.match(BEAR.safety.join(' '),/모서리/);assert.match(BEAR.safety.join(' '),/제자리에서 걸어요/);
 // 한 판의 동작은 모두가 함께 하는 셋뿐이고, 사람 수를 줄이는 동작이 없다.
 for(let seed=1;seed<=50;seed++)for(const round of [0,1])for(const s of bearRun(BEAR,seed,round))assert.ok(BEAR.steps.some(d=>d.cue===s.cue&&d.say===s.say));
 for(const w of ['사고가 준다','운동량','체력이 는다','심의','성취기준 완전 연계','연구가 증명'])assert.ok(!words.includes(w),w);
 // 짧은 해요체, 영어 없음.
 assert.doesNotMatch(words,/[A-Za-z]/);for(const r of BEAR.rules)assert.ok(r.length<=18,r);
});

test('말: 큰 글씨가 소리말에 들어 있고, 앉아서 하면 발을 구르지 않고 조용히 움직인다',()=>{
 const [sleep,stir,awake]=BEAR.steps;
 assert.equal(spokenStep(sleep.cue,sleep.say),'곰이 자요. 살금살금 걸어요.');
 assert.equal(spokenStep(awake.cue,awake.say),'얼음! 곰이 깼어요. 그대로 멈춰요.');
 for(const s of [sleep,stir]){assert.doesNotMatch(seatedText(s.say),/걸어요|굴러요/,s.say);assert.match(seatedText(s.say),/발을 움직여요/);}
 assert.doesNotMatch(BEAR.seated,/걸어요|굴러요/);assert.match(BEAR.seated,/발을 .*움직여요/);
});

test('등록: 활동 목록·검색·수업 자료·책상·자리 그림에 올라 있고, 성취기준 번호는 붙이지 않는다',()=>{
 assert.equal(LOW_PLAYS.filter(p=>p.bear).length,1);assert.equal(BEAR.pack,'animal');
 const def=LOW_GAME_DEFS.find(g=>g.type===ID)!;assert.deepEqual(def.grades,['1~2학년']);assert.equal(def.achievement?.code,'연계 확인 필요');
 assert.ok(AVAILABLE_GAMES.some(g=>g.type===ID),'활동 목록');
 for(const q of ['자는 곰','곰'])assert.ok(matchesActivitySearch(def,q),`검색: ${q}`);
 const meta=lowLessonMeta().find(m=>m.id===ID)!;assert.equal(meta.route,`/play/${ID}`);assert.match(meta.noDeviceAlternative!,/선생님이 곰이 돼요/);
 assert.match(finishLine(def),new RegExp(`곰이 ${BEAR_WAKES}번쯤 깨요.*분쯤`));
 // 책상을 밀지 않는다(모둠 책상 둘레를 돈다). 그래서 교실 수업의 놀이로도 뽑힌다.
 assert.equal(LOW_DESKS.get(ID),'keep');assert.ok(atSeat(ID)&&desksStay(ID));
 let picked=0;for(let seed=1;seed<=300;seed++)if(buildTodayPlan({...DEFAULT_TODAY,grade:'1~2학년',space:CLASSROOM_SPACE,minutes:40},seed).stages.some(s=>s.gameId===ID))picked++;
 assert.ok(picked>0,'수업 추천');
 const pic=START_PICTURES[ID];assert.equal(pic.frame,'around');assert.match(pic.line,/모둠마다.*한 방향으로 돌아요/);assert.ok(pic.line.length<=START_LINE_MAX);assert.match(START_FRAME_ALT.around,/같은 방향/);
});

test('화면: 곰은 그림 글자와 밝기로만 나타내고, 밝기는 번쩍이지 않게 바뀐다',()=>{
 const tsx=read('src/presentation/components/low/LowPlay.tsx'),css=read('src/presentation/components/low/LowBear.css');assert.match(tsx,/import '\.\/LowBear\.css';/);
 assert.match(tsx,/data-bear=\{step\.bear\}/);assert.match(tsx,/언제 깰지 몰라요/);
 assert.match(tsx,/lowRun\(play,fresh,round>0\?1:0\)/,'한 판을 끝낸 뒤에 시작하면 둘째 판 규칙');
 // 새 곰 그림(svg·이미지)이 없다.
 assert.doesNotMatch(tsx,/<svg|<img|\.png|\.svg/);
 const lum=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*r+0.7152*g+0.0722*b;};
 // 무대 색은 화면 모드가 바뀌어도 그대로다(한 번만 정한다). 그래서 밝기가 늘 같은 뜻이다.
 const ui=read('src/presentation/ui.css'),token=(name:string)=>{const all=[...ui.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`,'g'))];assert.equal(all.length,1,name);return all[0][1];};
 const dark=token('ui-stage'),light=token('ui-on-stage'),card=token('ui-stage-card');
 assert.ok(css.includes('.low-stage[data-bear]{background:var(--ui-stage);color:var(--ui-on-stage)}'));
 assert.ok(css.includes('.low-stage[data-bear=stir]{background:var(--ui-stage-card);background:color-mix(in srgb,var(--ui-stage) 75%,var(--ui-on-stage))}'));
 assert.ok(css.includes('.low-stage[data-bear=awake]{background:var(--ui-on-stage);color:var(--ui-stage)}'));
 const mix=`#${[1,3,5].map(i=>Math.round(parseInt(dark.slice(i,i+2),16)*0.75+parseInt(light.slice(i,i+2),16)*0.25).toString(16).padStart(2,'0')).join('')}`;
 const sleep={bg:lum(dark),ink:lum(light)},stir={bg:lum(mix),ink:lum(light)},old={bg:lum(card),ink:lum(light)},awake={bg:lum(light),ink:lum(dark)};
 // 잠 < 뒤척임 < 깸 순서로 밝고, 차이가 눈에 띈다(오래된 기기의 예비 색도 차례는 같다).
 assert.ok(sleep.bg<0.02&&stir.bg>sleep.bg*4&&awake.bg>0.7&&awake.bg>stir.bg*4,`${sleep.bg} ${stir.bg} ${awake.bg}`);assert.ok(old.bg>sleep.bg*2&&old.bg<awake.bg/4);
 // 세 밝기 모두에서 글이 읽힌다(대비 7:1 이상).
 for(const [name,c] of Object.entries({sleep,stir,old,awake})){const ratio=(Math.max(c.bg,c.ink)+0.05)/(Math.min(c.bg,c.ink)+0.05);assert.ok(ratio>=7,`${name} 대비 ${ratio.toFixed(1)}`);}
 assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b/i,'색은 정해 둔 것만 쓴다');
 // 밝기는 0.5초 넘게 걸려 바뀌고(가장 짧은 뒤척임 2초보다는 짧다), 움직임은 줄여진 움직임 설정이면 없다.
 const t=/\.low-stage\[data-bear\]\{transition:background-color (\.?\d*\.?\d+)s/.exec(css);assert.ok(t&&Number(t[1])>=0.5&&Number(t[1])<BEAR_STIR.min,String(t?.[1]));
 const anim=css.slice(css.indexOf('자는 곰')).match(/animation:low-bear[^;}]*/g)??[];assert.equal(anim.length,2);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\s*\.low-play:not\(\[data-paused\]\) \.low-stage\[data-bear=sleep\][^}]*animation:low-bear-nap[^}]*\}\s*\.low-play:not\(\[data-paused\]\) \.low-stage\[data-bear=stir\][^}]*animation:low-bear-stir[^}]*\}\s*\}/);
 for(const a of anim)assert.ok(Number(/(\d*\.?\d+)s/.exec(a)![1])>=1.5,`${a}: 빠르게 깜빡이지 않는다`);
});
