// 1~2학년 얼음 놀이와 교실 수업(화면): 멈출 때를 알려 주는 것이 없는지, 소리가 그 순간에 나는지, 이어 하기, 책상 그림, 다음 단추 표시.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {stage} from './stage-for-test';
import {T0,app,at,bag,textIn,walk,type Drawn} from './today-for-test';
import {DESK_LAYOUTS,LAYOUTS} from '../src/domain/layoutDiagrams';
import {LOW_PLAYS,LOW_PLAY_BY_ID,isFreezeStep,lowWatchSeconds} from '../src/domain/lowPlays';
import {lowRun} from '../src/domain/lowRun';
import {CLASSROOM_SPACE,DEFAULT_TODAY,GYM_SPACE,advanceRun,buildTodayPlan,startRun,type TodaySettings} from '../src/domain/todayLesson';

const FREEZE=LOW_PLAY_BY_ID.get('low-animal-freeze')!,FILE='src/presentation/components/low/LowPlay.tsx';
type Play=ReturnType<typeof stage>;
const open=(play=FREEZE,props:Record<string,unknown>={},opts?:Parameters<typeof stage>[3])=>stage(FILE,'LowPlay',{play,enqueueAction(){},...props},opts);
/** 판의 씨앗을 정해 놓고 돌린다(화면은 Math.random으로 씨앗을 고른다). */
const seeded=<T>(seeds:number[],run:()=>T):T=>{const real=Math.random;let i=0;Math.random=()=>seeds[Math.min(i++,seeds.length-1)]/2**32;try{return run();}finally{Math.random=real;}};
const root=(w:Play)=>w.nodes().find(n=>'data-low-play' in n.props)!;
const phase=(w:Play)=>String(root(w).props['data-phase']),index=(w:Play)=>Number(root(w).props['data-low-step']);
/** 화면에 있는 모든 글과 속성(글자·숫자·모양). 함수와 갈아 끼우는 조각만 뺀다. */
const everything=(w:Play)=>JSON.stringify(w.nodes().map(n=>[typeof n.type==='string'?n.type:'조각',Object.entries(n.props).filter(([k,v])=>k!=='children'&&typeof v!=='function'&&!(k==='voice'||k==='ref')).map(([k,v])=>[k,typeof v==='object'?JSON.stringify(v):String(v)])]))+' '+w.text();
const steps=(w:Play)=>w.nodes().filter(n=>n.props['data-step-next']!==undefined).map(n=>n.props);

test('얼음 놀이 화면: 움직이는 동안 남은 초·막대·다음 그림이 어디에도 없고, 시간이 가도 화면이 그대로다',()=>{
 for(const seed of [11,222,3333]){
  const run=lowRun(FREEZE,seed);
  seeded([9,seed],()=>{
   const w=open();w.click('data-low-start');let moves=0,ices=0;
   for(let guard=0;phase(w)!=='done'&&guard<3000;guard++){
    const i=index(w),freeze=isFreezeStep(run[i]);
    if(phase(w)==='do'){
     const first=everything(w),time=w.nodes().find(n=>n.props.className==='low-time')!;
     assert.doesNotMatch(w.text(),/\d+\s*초|가운데|남았/);assert.equal(w.nodes().some(n=>n.type==='i'),false,'줄어드는 막대');assert.doesNotMatch(first,/width/);
     // 점: 지난 얼음과 지금 것만. 앞으로 나올 것도, 모두 몇 개인지도 없다.
     const dots=w.nodes().filter(n=>n.type==='li'&&'data-state' in n.props).map(n=>n.props['data-state']);assert.ok(!dots.includes('next'));assert.equal(dots.length,run.slice(0,i).filter(isFreezeStep).length+1);
     assert.equal(w.nodes().find(n=>n.props.className==='low-dots')!.props['aria-label'],`${i+1}번째 동작`);
     if(freeze){ices++;assert.match(w.text(),new RegExp(`${ices}번째 얼음이에요`));}
     else{moves++;assert.match(w.text(),/언제 멈출지 몰라요/);assert.doesNotMatch(first.replaceAll(FREEZE.name,''),/얼음/,'멈추라는 말이나 그림 이름이 미리 나오지 않는다');}
     assert.ok(time);
     // 그 동작이 끝나기 0.2초 앞까지 화면이 한 글자도 바뀌지 않는다: 다른 표시로도 때를 알 수 없다.
     w.run((run[i].seconds*1000)-200);assert.equal(index(w),i);assert.equal(everything(w),first,`${i}번째 동작`);
     w.run(200);
    }
    w.run(100);
   }
   assert.equal(moves,7);assert.equal(ices,7);
  });
 }
});

test('얼음 놀이 화면: 남은 시간이 다른 두 판도 같은 동작을 하는 동안은 화면이 똑같다',()=>{
 const cue=(seed:number)=>lowRun(FREEZE,seed)[0],a=1,b=Array.from({length:400},(_,i)=>i+2).find(s=>cue(s).at===cue(a).at&&Math.abs(cue(s).seconds-cue(a).seconds)>=4)!;assert.ok(b);
 const look=(seed:number)=>seeded([9,seed],()=>{const w=open();w.click('data-low-start');w.click('data-low-next');w.run(1000);assert.equal(phase(w),'do');return everything(w);});
 assert.equal(look(a),look(b));
});

test('얼음 놀이 소리: "얼음!"은 멈추는 바로 그때 딱 소리와 함께 나오고, 그 앞에는 어떤 말도 얼음을 알리지 않는다',()=>{
 for(const seated of [false,true]){
  const seed=77,run=lowRun(FREEZE,seed);
  seeded([9,seed],()=>{
   const w=open();if(seated)w.click('data-low-seated');w.click('data-low-start');const times:number[]=[];let was='';
   for(let n=0;n<3000&&phase(w)!=='done';n++){w.run(50);const now=`${index(w)}${phase(w)}`;if(now!==was&&phase(w)==='do'&&isFreezeStep(run[index(w)]))times.push(w.now());was=now;}
   const ice=w.log.filter(l=>/얼음|멈/.test(l.what)),snap=w.log.filter(l=>l.what==='sfxSurprise');assert.equal(times.length,7);assert.equal(ice.length,7,JSON.stringify(ice));assert.equal(snap.length,7);
   times.forEach((t,i)=>{assert.ok(t-ice[i].at<=50&&t>=ice[i].at,`${t} ${ice[i].at}`);assert.equal(ice[i].at,snap[i].at);assert.match(ice[i].what,/^말:(작은 |큰 )?얼음!/);});
  });
 }
});

test('한 판의 차례는 다시 그려도 그대로이고, 다시 시작하거나 "한 번 더" 하면 새 판이다',()=>{
 seeded([9,501,502,503],()=>{
  const w=open(FREEZE,{stamp:true}),walkAll=(seed:number)=>{const run=lowRun(FREEZE,seed);for(let i=0;i<run.length;i++){w.flush();w.run(30);assert.equal(index(w),i);assert.match(w.text(),new RegExp(run[i].cue));if(!isFreezeStep(run[i]))w.click('data-low-next');if(i===3)w.run((run[i].seconds*1000)/2+200);w.click('data-low-next');}assert.equal(phase(w),'done');};
  w.click('data-low-start');walkAll(501);w.run(2000);w.click('data-low-again');walkAll(502);
 });
 assert.notDeepEqual(lowRun(FREEZE,501).map(s=>[s.at,s.seconds]),lowRun(FREEZE,502).map(s=>[s.at,s.seconds]));
});

test('새로고침 뒤 이어 하기: 하던 판의 같은 동작부터 같은 차례와 시간으로 잇는다. 씨앗이 없는 예전 값도 이어진다',()=>{
 const session=new Map<string,string>(),run=lowRun(FREEZE,888);
 const seconds=(w:Play)=>{const i=index(w),from=w.now();for(let n=0;n<400&&index(w)===i;n++)w.run(100);return Math.round((w.now()-from)/1000);};
 const t=seeded([9,888],()=>{const w=open(FREEZE,{},{session});w.click('data-low-start');for(let i=0;i<4;i++){if(!isFreezeStep(run[i]))w.click('data-low-next');w.run(run[i].seconds*1000+50);}assert.equal(index(w),4);return w.now();});
 const saved=JSON.parse([...session.values()][0]);assert.equal(saved.data.seed,888);assert.equal(saved.step,4);
 const card=(w:Play)=>w.nodes().find(n=>typeof n.props.onResume==='function')!;
 seeded([123],()=>{
  const w=open(FREEZE,{},{session,start:t+5000}),c=card(w);assert.equal(c.props.label,'5번째 동작');
  // 이 화면의 으뜸 단추는 '이어 하기' 하나다.
  assert.equal(c.props.stepNext,true);assert.deepEqual(steps(w),[]);
  (c.props.onResume as ()=>void)();w.flush();assert.equal(index(w),4);
  for(let i=4;i<run.length;i++){assert.match(w.text(),new RegExp(run[i].cue),`${i}`);const took=seconds2(w,run[i].seconds,isFreezeStep(run[i]));assert.ok(took,`${i}번째 동작의 시간`);}
  assert.equal(phase(w),'done');assert.equal(session.size,0,'끝나면 지운다');
 });
 const old=structuredClone(saved);delete old.data.seed;session.set('play-resume:class:low-animal-freeze',JSON.stringify(old));
 seeded([321],()=>{const w=open(FREEZE,{},{session,start:t+5000});(card(w).props.onResume as ()=>void)();w.flush();assert.equal(index(w),4);assert.match(w.text(),new RegExp(lowRun(FREEZE,321)[4].cue));assert.ok(seconds(w)>0);});
 // 섞지 않는 놀이는 씨앗을 적지 않는다.
 const other=new Map<string,string>(),w=open(LOW_PLAY_BY_ID.get('low-animal-parade')!,{},{session:other});w.click('data-low-start');w.click('data-low-next');w.click('data-low-next');assert.equal('seed' in JSON.parse([...other.values()][0]).data,false);
});
/** 지금 동작을 '바로 하기'로 시작해, 적힌 시간에 꼭 맞춰 다음으로 넘어가는지. */
function seconds2(w:Play,sec:number,freeze:boolean){const i=index(w);if(!freeze)w.click('data-low-next');w.run(sec*1000-300);const still=index(w)===i&&phase(w)==='do';w.run(400);return still&&(phase(w)==='done'||index(w)===i+1);}

test('시작 화면: 동물 다섯과 얼음 하나를 모아 보이고, 차례나 시간을 알려 주지 않는다',()=>{
 const w=open(),list=w.nodes().find(n=>n.props.className==='low-preview')!;assert.equal(list.props['aria-label'],'이런 동작을 해요 · 6가지');
 assert.doesNotMatch(w.text(),/\d+\s*초/);assert.match(w.nodes().flatMap(n=>n.props.rules as string[]|undefined??[]).join(' '),/언제 멈출지 몰라요/,'규칙 세 줄(StartRules)에 적혀 있다');
 const seen=new Set(Array.from({length:5},(_,i)=>seeded([i*1e8,i],()=>open().text())));assert.equal(seen.size,1,'어떤 판이든 시작 화면은 같다');
});

test('얼음이 든 다른 놀이도 다음 그림을 가리고, 얼음이 없는 놀이는 전처럼 모두 보인다',()=>{
 for(const p of LOW_PLAYS.filter(x=>!x.calm)){
  const w=open(p),ice=p.steps.some(isFreezeStep);w.click('data-low-start');
  for(let i=0;i<p.steps.length;i++){
   const dots=w.nodes().filter(n=>n.type==='li'&&'data-state' in n.props).map(n=>n.props['data-state']),label=String(w.nodes().find(n=>n.props.className==='low-dots')!.props['aria-label']);
   if(ice){assert.ok(!dots.includes('next'),p.id);assert.doesNotMatch(label,/가지 가운데/,p.id);}
   else{assert.equal(dots.length,p.steps.length,p.id);assert.equal(label,`${p.steps.length}가지 가운데 ${i+1}번째`);}
   if(lowWatchSeconds(p.steps[i]))w.click('data-low-next');if(!p.mix&&!p.bear)assert.match(w.text(),/\d+초/,`${p.id}: 섞지 않는 놀이의 남은 시간은 그대로`);
   if(i<p.steps.length-1)w.click('data-low-next');
  }
 }
});

// ── 다음 단추 표시(data-step-next) ──────────────────────────────

test('놀이 화면마다 다음 단추 표시는 하나뿐이고, 놀이를 끝내 버리는 단추만 두 번 눌러야 한다',()=>{
 for(const [props,opts] of [[{},''],[{stamp:true},'선생님'],[{stamp:true,onNext(){},lesson:{rounds:2,minutes:7,startedAt:1_000_000}},'수업']] as const){
  const w=open(FREEZE,props),one=()=>{const list=steps(w);assert.equal(list.length,1,`${opts} ${phase(w)}: ${list.length}개`);return list[0];};
  assert.ok('data-low-start' in one());assert.equal(one()['data-step-next'],'');w.click('data-low-start');
  assert.equal(phase(w),'watch');assert.ok('data-low-next' in one());assert.equal(one()['data-step-next'],'');
  // 멈춰 두었으면 '이어서'가 으뜸 단추다.
  w.click('data-low-pause');assert.ok('data-low-pause' in one());w.click('data-low-pause');
  for(let n=0;n<60&&phase(w)!=='done';n++){const last=index(w)===13&&phase(w)==='do';assert.ok('data-low-next' in one());assert.equal(one()['data-step-next'],last?'confirm':'',`${index(w)} ${phase(w)}`);if(!index(w)&&phase(w)==='do')w.run(6000);if(phase(w)!=='done')w.click('data-low-next');}
  assert.equal(phase(w),'done');const big=one();assert.equal(big['data-step-next'],'');assert.equal(big.className,'low-start');
 }
});

const LOW:TodaySettings={...DEFAULT_TODAY,grade:'1~2학년' as TodaySettings['grade'],space:CLASSROOM_SPACE,noGear:true};
const marks=(all:Drawn[])=>all.filter(n=>n.props['data-step-next']!==undefined);
const lesson=(settings:TodaySettings,stageNo:number)=>{let run=startRun(buildTodayPlan(settings,5),T0),m=0;for(let i=0;i<stageNo;i++)run=advanceRun(run,'done',at(m+=run.plan.stages[i].minutes));return {run,m};};

test('오늘 수업 단계 화면: 채운 단추 하나에만 표시가 있고, 수업을 끝내는 단추는 두 번이다. 계획·끝 화면에는 없다',async()=>{
 for(const settings of [LOW,{...DEFAULT_TODAY,space:GYM_SPACE}]){
  const saved=bag();saved.setItem('physical_today_settings_v1',JSON.stringify(settings));
  const plan=(await app('/today',{saved})).show();assert.equal(marks(plan.all).length,0,'계획 화면');assert.ok(plan.has('data-today-change'));
  const count=buildTodayPlan(settings,5).stages.length;
  for(let i=0;i<count;i++){
   const {run,m}=lesson(settings,i),s=(await app('/today',{run,now:at(m)+1000})).show(),list=marks(s.all),why=`${i}번째: ${list.map(textIn)}`;
   assert.equal(list.length,1,why);assert.match(String(list[0].props.className),/primary/,why);
   assert.equal(list[0].props['data-step-next'],i===count-1?'confirm':'',why);if(i<count-1)assert.match(textIn(list[0]),/^(▶|다음)/,why);
  }
  // 종이 울렸으면 '수업 끝내기', 미리 눌러 둔 시작이면 '지금부터 다시'가 으뜸 단추다. 둘 다 두 번 눌러야 한다.
  const late=(await app('/today',{run:lesson(settings,2).run,now:at(settings.minutes+1)})).show(),end=marks(late.all);assert.equal(end.length,1);assert.equal(end[0].props['data-step-next'],'confirm');assert.ok('data-end-here' in end[0].props||'data-restart' in end[0].props);
  // 단계를 다 써서 '다음 ▶'이 앞에 나오면 표시도 그리로 옮겨 간다.
  const used=(await app('/today',{run:lesson(settings,1).run,now:at(lesson(settings,2).m)+1000})).show(),next=marks(used.all);assert.equal(next.length,1);assert.match(textIn(next[0]),/^다음 ▶/);
 }
 const {run,m}=lesson(LOW,buildTodayPlan(LOW,5).stages.length),done=(await app('/today',{run,now:at(m)+1000})).show();assert.match(done.h1,/오늘 수업을 마쳤어요/);assert.equal(marks(done.all).length,0);
});

// ── 책상 그림 ──────────────────────────────

test('계획 화면: 교실 1~2학년 수업에만 책상 그림이 한 장 있고, 시작하면 나오지 않는다',async()=>{
 const pictures=(all:Drawn[])=>Array.from(all).filter(n=>'data-layout' in n.props).map(n=>String(n.props['data-layout']));
 const saved=bag();saved.setItem('physical_today_settings_v1',JSON.stringify({...LOW,minutes:30}));
 const a=await app('/today',{saved}),seen=new Map<string,string>();
 for(let i=0;i<120&&seen.size<2;i++){
  const s=a.show(),gear=s.one('data-low-gear'),[kind,...rest]=pictures(s.all);assert.deepEqual(rest,[]);assert.ok(kind==='keep'||kind==='push');assert.deepEqual(pictures(walk(gear.kids)),[kind],'챙길 것 칸 안에 있다');
  assert.ok(textIn(gear).includes(DESK_LAYOUTS[kind].caption));seen.set(kind,textIn(gear));a.click(/다른 활동으로/);
 }
 assert.deepEqual([...seen.keys()].sort(),['keep','push']);
 for(const other of [{...LOW,space:GYM_SPACE},{...DEFAULT_TODAY,space:CLASSROOM_SPACE}]){const s=bag();s.setItem('physical_today_settings_v1',JSON.stringify(other));assert.deepEqual(pictures((await app('/today',{saved:s})).show().all),[]);}
 const {run,m}=lesson(LOW,1);assert.deepEqual(pictures((await app('/today',{run,now:at(m)+1000})).show().all),[],'수업을 시작한 뒤');
});

test('책상 그림 두 장: 짧은 한 줄이 붙고, 활동 하나의 배치 그림(LAYOUTS)에는 섞이지 않는다',async()=>{
 const {LayoutDiagram}=await import('../src/presentation/components/LayoutDiagram');
 for(const [kind,word] of [['keep',/의자를 넣고 의자 옆에 서요/],['push',/책상을 벽 쪽으로 밀고 가운데를 비워요/]] as const){
  const spec=DESK_LAYOUTS[kind],html=await renderHtml(createElement(LayoutDiagram,{spec}));
  assert.match(textOf(html),word);assert.ok(spec.caption.length<=35,spec.caption);assert.match(html,/role="img" aria-label="배치 그림: 책상/);assert.ok((html.match(/ld-room-desk/g)??[]).length>=8&&(html.match(/ld-child/g)??[]).length>=8);assert.equal(html.includes('ld-floor'),kind==='push');assert.doesNotMatch(html,/<a /);
 }
 assert.ok(!Object.values(LAYOUTS).some(l=>l.kind==='keep'||l.kind==='push'));
});
