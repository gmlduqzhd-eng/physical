/**
 * 스페이스나 발표용 리모컨(PageDown) 한 번으로 넘어가기.
 * 판단(application/stepKeys.ts)은 가짜 화면과 가짜 시계로 실제로 눌러 보고, 화면은 으뜸 단추에 표시가 붙어 있는지 본다.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createElement} from 'react';
import {renderHtml,textOf} from './render-for-test';
import {STEP_CONFIRM,STEP_CONFIRM_MS,STEP_HOLD_MS,awayStepButton,createStepKeys,holdStepKeys,pickStepButton,spacePressesTarget,stepConfirmed,stepKeyOf,stepKeysHeld,type StepButton} from '../src/application/stepKeys';
import {keyToFunCommand} from '../src/application/funCommandBus';
import {PHONE_PLAY_BY_ID} from '../src/domain/phonePlayCatalog';

const read=(p:string)=>readFileSync(resolve(import.meta.dirname,'..',p),'utf8');
/** 태그와 종류만 있는 가짜 요소. inside는 그 요소를 감싼(또는 그 요소인) 태그다. */
const at=(tagName:string,more:Record<string,unknown>={},...inside:string[])=>({tagName,...more,closest:(q:string)=>[tagName.toLowerCase(),...inside].some(t=>q.split(',').includes(t))||null});
const button=(el:string,more:Partial<StepButton<string>>={}):StepButton<string>=>({el,label:el,confirm:false,place:'seen',inDialog:false,bar:false,...more});

/** 가짜 화면 하나. 키를 누르면 어떤 단추가 눌렸고, 키의 원래 일(넘겨 보기·단추 누르기)이 막혔는지 돌려준다. */
function screen(list:StepButton<string>[],more:{dialogOpen?:boolean;blocked?:boolean;/** 다른 처리기(대표 게임 엔진). 키를 썼으면 true */ engine?:(key:string)=>boolean;reveal?:(el:string)=>boolean}={}){
 // 누른 때는 앱에 하나뿐인 값이라, 화면마다 앞 화면과 멀리 떨어진 시각에서 시작한다.
 const world={list,...more,now:(clock+=1e6),pressed:[] as string[],asking:false,confirmed:[] as boolean[],engineKeys:0,revealed:[] as string[]};
 const keys=createStepKeys<string>({blocked:()=>!!world.blocked,buttons:()=>({list:world.list,dialogOpen:!!world.dialogOpen}),press:el=>{world.pressed.push(el);world.confirmed.push(stepConfirmed());},
  reveal:el=>{const ok=world.reveal?.(el)??false;if(ok)world.revealed.push(el);return ok;},ask:on=>{world.asking=on;},now:()=>world.now});
 const press=(key:string,event:Record<string,unknown>={})=>{
  let stopped=false;const e={key,target:at('BODY'),defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){stopped=true;},...event};
  keys.first(e);if(!stopped&&!e.defaultPrevented&&world.engine?.(key)){world.engineKeys++;e.preventDefault();}
  if(!stopped)keys.last(e);
  return {blocked:e.defaultPrevented};
 };
 return {world,press,settle:()=>keys.settle(),wait:(ms:number)=>{world.now+=ms;}};
}
let clock=1e9;

// ── 어떤 키를 받는지 ───────────────────────────────

test('받는 키는 스페이스와 PageDown이고, PageUp은 막기만 한다. 다른 키와 보조키는 받지 않는다',()=>{
 for(const key of [' ','PageDown'])assert.equal(stepKeyOf({key}),'next',key);
 assert.equal(stepKeyOf({key:'PageUp'}),'back');
 for(const key of ['Enter','ArrowRight','ArrowDown','Escape','n','F5','Tab','.','b','End'])assert.equal(stepKeyOf({key}),null,key);
 for(const more of [{shiftKey:true},{altKey:true},{ctrlKey:true},{metaKey:true},{isComposing:true}])for(const key of [' ','PageDown','PageUp'])assert.equal(stepKeyOf({key,...more}),null,`${key} ${Object.keys(more)}`);
});

test('글 쓰는 칸·고르기 칸에서는 받지 않는다. 라디오·체크박스·단추 위에서는 PageDown만 받는다',()=>{
 for(const target of [at('INPUT',{type:'text'}),at('INPUT',{type:'number'}),at('INPUT'),at('TEXTAREA'),at('SELECT'),at('DIV',{isContentEditable:true}),at('INPUT',{type:'range'})])
  for(const key of [' ','PageDown','PageUp'])assert.equal(stepKeyOf({key,target}),null,`${target.tagName} ${key}`);
 for(const type of ['radio','checkbox']){assert.equal(stepKeyOf({key:' ',target:at('INPUT',{type})}),null,type);assert.equal(stepKeyOf({key:'PageDown',target:at('INPUT',{type})}),'next',type);}
 // 초점이 있는 단추의 스페이스는 그 단추의 원래 동작이다.
 for(const target of [at('BUTTON'),at('A'),at('SUMMARY'),at('SPAN',{},'button'),at('DIV',{},'[role="button"]')]){assert.equal(spacePressesTarget({key:' ',target}),true,target.tagName);assert.equal(spacePressesTarget({key:'PageDown',target}),false,target.tagName);}
 for(const target of [at('BODY'),at('H1'),at('SECTION'),null])assert.equal(spacePressesTarget({key:' ',target}),false);
});

// ── 어느 단추를 누르는지 ─────────────────────────────

test('단추가 여럿이면: 창 안의 것 → 가려지지 않은 것 → 문서에서 먼저 나온 것. 수업 막대는 늘 마지막이다',()=>{
 const bar=button('막대',{bar:true,confirm:true}),a=button('가'),b=button('나');
 assert.equal(pickStepButton([bar,a,b],false),a,'막대가 문서에서 먼저 나와도 화면의 단추가 먼저');
 assert.equal(pickStepButton([a,b,bar],false),a);assert.equal(pickStepButton([bar],false),bar);
 // 맨 위에 뜬 것: 다른 화면에 가려진 단추는 누르지 않는다.
 assert.equal(pickStepButton([button('밑',{place:'covered'}),b,bar],false),b);assert.equal(pickStepButton([button('밑',{place:'covered'}),bar],false),bar);
 // 창이 떠 있으면 그 창 안의 것만. 표시가 없으면 뒤의 단추도 막대도 누르지 않는다.
 const inside=button('창',{inDialog:true}),sure=button('창의 다음',{inDialog:true,bar:true});
 assert.equal(pickStepButton([bar,a,inside],true),inside);assert.equal(pickStepButton([a,sure],true),sure);assert.equal(pickStepButton([bar,a,b],true),null);
 assert.equal(pickStepButton([],false),null);assert.equal(pickStepButton([],true),null);
});

test('활동의 단추가 화면 밖에 있거나 잠깐 꺼져 있으면 막대로 활동을 건너뛰지 않는다',()=>{
 const bar=button('막대',{bar:true}),away=button('밖',{place:'away'}),off=button('꺼짐',{place:'off'});
 assert.equal(pickStepButton([away,bar],false),null);assert.equal(pickStepButton([off,bar],false),null);
 assert.equal(pickStepButton([away,button('보임'),bar],false)?.el,'보임');
 assert.equal(awayStepButton([away,bar],false),away);assert.equal(awayStepButton([bar],false),null);assert.equal(awayStepButton([],false),null);
 assert.equal(awayStepButton([off,away],false),null,'보이는 단추가 꺼져 있을 뿐이면 화면을 옮기지 않는다');
 assert.equal(awayStepButton([away],true),null);assert.equal(awayStepButton([{...away,inDialog:true}],true)?.el,'밖');
});

// ── 누르기 ──────────────────────────────────────

test('한 번 누르면 한 번 눌리고, 키가 원래 하던 일(넘겨 보기)은 막는다. 단추에 초점이 남아 있어도 PageDown은 된다',()=>{
 for(const key of [' ','PageDown']){const s=screen([button('시작'),button('막대',{bar:true})]);assert.equal(s.press(key).blocked,true);assert.deepEqual(s.world.pressed,['시작'],key);assert.equal(s.world.asking,false);}
 const s=screen([button('시작')]);
 assert.equal(s.press(' ',{target:at('BUTTON')}).blocked,false,'초점이 있는 단추가 스스로 눌린다');assert.deepEqual(s.world.pressed,[]);
 s.press('PageDown',{target:at('BUTTON')});assert.deepEqual(s.world.pressed,['시작']);
});

test('두 번 튄 누름은 다음 화면을 넘기지 않는다: 0.7초 동안은 다른 처리기도 받지 못하게 버린다',()=>{
 const s=screen([button('시작')]);s.press('PageDown');
 // 시작하면 대표 게임이 나와 키를 받는다.
 s.world.list=[button('다음 화면')];s.world.engine=()=>true;
 for(const ms of [40,200,STEP_HOLD_MS-241]){s.wait(ms);assert.equal(s.press('PageDown').blocked,true,'화면이 내려가지도 않는다');}
 assert.deepEqual(s.world.pressed,['시작']);assert.equal(s.world.engineKeys,0,'엔진도 받지 않는다');
 s.wait(1);s.press('PageDown');assert.equal(s.world.engineKeys,1);assert.deepEqual(s.world.pressed,['시작'],'엔진이 쓴 키를 또 쓰지 않는다');
 // 버리는 동안에도 글 쓰는 칸은 그대로 쓴다.
 const t=screen([button('시작')]);t.press(' ');t.wait(100);assert.equal(t.press(' ',{target:at('INPUT',{type:'text'})}).blocked,false);
});

test('하는 도중에 넘기는 단추(confirm)는 한 번 더 누르라고 알리고, 3초 안에 다시 눌러야 넘어간다',()=>{
 const s=screen([button('끝내기',{confirm:true})]);
 s.press('PageDown');assert.deepEqual(s.world.pressed,[]);assert.equal(s.world.asking,true);
 s.wait(STEP_HOLD_MS-1);s.press('PageDown');assert.deepEqual(s.world.pressed,[],'튄 누름은 둘째 누름이 아니다');assert.equal(s.world.asking,true);
 s.wait(1);s.press('PageDown');assert.deepEqual(s.world.pressed,['끝내기']);assert.equal(s.world.asking,false);assert.deepEqual(s.world.confirmed,[true],'확인을 마친 누름이라고 단추가 알 수 있다');assert.equal(stepConfirmed(),false);
 // 3초가 지나면 처음부터 다시 묻는다.
 const late=screen([button('끝내기',{confirm:true})]);late.press(' ');late.wait(STEP_CONFIRM_MS);late.press(' ');assert.deepEqual(late.world.pressed,[]);assert.equal(late.world.asking,true);
 late.wait(STEP_CONFIRM_MS-1);late.settle();assert.equal(late.world.asking,true);late.wait(1);late.settle();assert.equal(late.world.asking,false,'3초 뒤에는 물음도 사라진다');
 // 바로 넘어가는 단추는 확인을 마친 것으로 치지 않는다.
 const plain=screen([button('시작')]);plain.press(' ');assert.deepEqual(plain.world.confirmed,[false]);
});

test('한 번 더 누르려던 사이에 활동이 스스로 끝나면, 새 화면의 단추를 대신 누르지 않는다',()=>{
 for(const next of [button('기록'),button('다시',{label:'다음 과제로'})]){
  // 묻는 동안 가끔 살펴보다가 거둔다.
  const s=screen([button('다시',{label:'마치기',confirm:true})]);s.press('PageDown');s.wait(1000);s.world.list=[next];s.settle();assert.equal(s.world.asking,false,next.label);
  s.wait(100);s.press('PageDown');assert.deepEqual(s.world.pressed,[],next.label);s.wait(STEP_HOLD_MS);s.press('PageDown');assert.deepEqual(s.world.pressed,[next.el]);
  // 살펴보기 바로 전에 눌러도 같다.
  const t=screen([button('다시',{label:'마치기',confirm:true})]);t.press('PageDown');t.wait(1000);t.world.list=[next];t.press('PageDown');assert.deepEqual(t.world.pressed,[],next.label);assert.equal(t.world.asking,false);
 }
});

test('대표 게임이 이미 쓴 키, 꾹 누름, 리모컨 창·수업방이 멈춘 덮개는 무시한다',()=>{
 const game=screen([button('막대',{bar:true})],{engine:()=>true});assert.equal(game.press('PageDown').blocked,true);assert.equal(game.world.engineKeys,1);assert.deepEqual(game.world.pressed,[]);
 const over=screen([button('막대',{bar:true})],{blocked:true});assert.equal(over.press('PageDown').blocked,false);assert.deepEqual(over.world.pressed,[]);
 // 꾹 누르고 있으면 한 번만 세고, 그동안 화면이 주르륵 내려가지 않는다. 우리가 쓰지 않은 키의 꾹 누름은 막지 않는다.
 const held=screen([button('시작')]);held.press('PageDown');for(let i=0;i<20;i++){held.wait(100);assert.equal(held.press('PageDown',{repeat:true}).blocked,true);}assert.deepEqual(held.world.pressed,['시작']);
 const long=screen([]);long.press('PageDown');assert.equal(long.press('PageDown',{repeat:true}).blocked,false);
});

test('창이 떠 있으면 창 안에 표시된 단추만 누르고, 없으면 아무것도 막지 않는다',()=>{
 const none=screen([button('시작'),button('막대',{bar:true})],{dialogOpen:true});assert.equal(none.press('PageDown').blocked,false);assert.deepEqual(none.world.pressed,[]);
 const some=screen([button('시작'),button('다음',{inDialog:true,bar:true})],{dialogOpen:true});some.press('PageDown');assert.deepEqual(some.world.pressed,['다음']);
});

test('긴 화면을 막지 않는다: 보이는 표시 단추가 없으면 PageDown·PageUp·스페이스는 원래대로 넘겨 본다',()=>{
 for(const list of [[],[button('밖',{place:'away'})],[button('밖',{place:'away'}),button('막대',{bar:true})]])for(const key of ['PageDown','PageUp',' ']){
  const s=screen(list);assert.equal(s.press(key).blocked,false,`${key} ${list.length}`);assert.deepEqual(s.world.pressed,[]);
  // 막지 않은 누름은 세지도 않는다: 이어 누르면 계속 내려간다.
  s.wait(50);assert.equal(s.press(key).blocked,false);
 }
 // 활동 찾기·안내처럼 읽고 고르는 화면에는 표시를 달지 않는다.
 for(const f of ['ActivityLibrary','UnifiedHomePage','Manual','TeacherGuidePage'])assert.ok(!read(`src/presentation/${f}.tsx`).includes('data-step-next'),f);
});

test('화면을 덮은 칸 안에서 밀려난 단추는 키로 내려가지 않으므로 대신 보여 주고, 다시 누르면 눌린다',()=>{
 const s=screen([button('시작',{place:'away'})],{reveal:()=>true});assert.equal(s.press('PageDown').blocked,true);assert.deepEqual([s.world.revealed,s.world.pressed],[['시작'],[]]);
 s.world.list=[button('시작')];s.wait(100);s.press('PageDown');assert.deepEqual(s.world.pressed,[],'튄 누름으로 바로 시작하지 않는다');s.wait(STEP_HOLD_MS);s.press('PageDown');assert.deepEqual(s.world.pressed,['시작']);
 assert.equal(screen([button('시작',{place:'away'})],{reveal:()=>true}).press('PageUp').blocked,false);
});

test('PageUp은 누를 단추가 보일 때 화면이 튀지 않게 막기만 한다',()=>{
 const s=screen([button('시작')]);assert.equal(s.press('PageUp').blocked,true);assert.deepEqual(s.world.pressed,[]);
 s.press('PageDown');assert.deepEqual(s.world.pressed,['시작'],'PageUp 바로 뒤에도 넘어간다');
});

// ── 대표 게임 엔진과 함께 ───────────────────────────

test('대표 게임은 PageDown도 스페이스와 똑같이 다음으로 받고, 글 쓰는 칸과 슬라이더에서는 받지 않는다',()=>{
 for(const target of [undefined,at('BUTTON'),at('INPUT',{type:'radio'}),at('INPUT',{type:'checkbox'})])assert.deepEqual(keyToFunCommand({key:'PageDown',target}),{type:'next'});
 for(const target of [at('INPUT',{type:'text'}),at('SELECT'),at('TEXTAREA'),at('INPUT',{type:'range'})])assert.equal(keyToFunCommand({key:'PageDown',target}),null,target.tagName);
 assert.equal(keyToFunCommand({key:'PageUp'}),null);
 const engine=read('src/presentation/components/fun/useFunEngine.ts'),onKey=engine.slice(engine.indexOf('const onKey='),engine.indexOf("window.addEventListener('keydown',onKey)"));
 // 본게임은 지금처럼 두 번 눌러야 넘어간다. 멈춘 동안에는 덮개 뒤에서 넘어가지 않고 쓰지 않은 키로 남겨(StepKeys가 '다시 시작'을 누른다), PageDown을 쓴 때를 함께 세어 튄 누름을 버린다.
 const order=["if(!cmd)return;","isRemotePanelOpen()&&cmd.type!=='pause'","if(cmd.type==='next'&&stateRef.current.paused)return;","e.preventDefault();","if(e.key==='PageDown')holdStepKeys();","if(!armed.current){arm();return;}","bus.dispatch(cmd,'key')"].map(x=>onKey.indexOf(x));
 assert.ok(order.every((n,i)=>n>=0&&(!i||n>order[i-1])),String(order));
 assert.match(engine,new RegExp(`export const SKIP_CONFIRM_MS=${STEP_CONFIRM_MS};`),'한 번 더 누르기를 기다리는 시간은 어디서나 같다');
 holdStepKeys(1000);assert.equal(stepKeysHeld(1000+STEP_HOLD_MS-1),true);assert.equal(stepKeysHeld(1000+STEP_HOLD_MS),false);
});

test('처리기는 앱에 하나이고, 대표 게임 파일을 앱 첫 묶음으로 끌어오지 않는다',()=>{
 const app=read('src/App.tsx');assert.equal(app.split('<StepKeys />').length,2);assert.ok(app.indexOf('<BrowserRouter>')<app.indexOf('<StepKeys />')&&app.indexOf('<StepKeys />')<app.indexOf('<Routes>'));
 const seen=new Set<string>(),visit=(file:string)=>{if(seen.has(file))return;seen.add(file);for(const m of read(file).matchAll(/from '(\.[^']+)'/g)){const base=resolve('/',dirname(file),m[1]).slice(1),hit=[`${base}.ts`,`${base}.tsx`].find(f=>existsSync(resolve(import.meta.dirname,'..',f)));assert.ok(hit,m[1]);visit(hit);}};
 visit('src/presentation/components/StepKeys.tsx');
 assert.deepEqual([...seen].sort(),['src/application/keyTargets.ts','src/application/stepKeys.ts','src/presentation/components/StepKeys.tsx','src/presentation/components/fun/remotePanelState.ts']);
 const view=read('src/presentation/components/StepKeys.tsx');
 // 게임의 처리기는 나중에 걸리므로 누를 때마다 맨 뒤로 다시 건다. 숨긴 창은 창으로 치지 않는다.
 assert.match(view,/keys\.first\(e\);window\.removeEventListener\('keydown',last\);window\.addEventListener\('keydown',last\);/);
 assert.match(view,/\[aria-modal="true"\],\[role="alertdialog"\],dialog\[open\]'\)\]\.filter\(shown\)/);
 assert.match(view,/isRemotePanelOpen\(\)\|\|\[\.\.\.document\.querySelectorAll\('\.activity-classroom-pause,\.fun-paused\[data-confirming\]'\)\]\.some\(shown\)/);
 assert.match(view,/<div className="step-keys-hint" role="status" aria-live="assertive">\{asking&&<b>한 번 더 누르면 넘어가요<\/b>\}<\/div>/,'화면 낭독기에도 알린다');
});

// ── 화면의 표시 ───────────────────────────────────

/** 표시가 붙은 단추의 글과 값. */
const marked=(html:string)=>[...html.matchAll(/<button([^>]*)>([^]*?)<\/button>/g)].filter(m=>m[1].includes('data-step-next')).map(m=>`${textOf(m[2])}${m[1].includes(`data-step-next="${STEP_CONFIRM}"`)?' (한 번 더)':''}`);
test('첫 화면마다 으뜸 단추 하나에 표시가 붙는다: 휴대폰 놀이·스트레칭·이어 하기',async()=>{
 const {PhonePlay}=await import('../src/presentation/components/minigames/common/PhonePlay');
 const {StretchTimer}=await import('../src/presentation/components/minigames/StretchTimer');
 const {PlayResumeCard}=await import('../src/presentation/components/PlayResumeCard');
 const {ThemeProvider}=await import('../src/application/ThemeContext');
 const nothing=()=>{},base={groupId:'g',enqueueAction:nothing,onExit:nothing};
 const phone=async(solo:boolean)=>marked(await renderHtml(createElement(ThemeProvider,null,createElement(PhonePlay as never,{...base,play:PHONE_PLAY_BY_ID.get('phone-play-010'),solo} as never)),'/play/phone-play-010'));
 for(const solo of [false,true]){const list=await phone(solo);assert.equal(list.length,1,list.join(' · '));assert.match(list[0],solo?/놀이 방법 익히기/:/^▶ 시작/);}
 const stretch=marked(await renderHtml(createElement(ThemeProvider,null,createElement(StretchTimer as never,base as never)),'/play/stretch'));assert.deepEqual(stretch,['▶ 스트레칭 시작']);
 const card=(stepNext?:boolean)=>renderHtml(createElement(PlayResumeCard,{label:'2번째 과제',stepNext,onResume:nothing,onRestart:nothing}));
 assert.deepEqual(marked(await card(true)),['⏯ 2번째 과제부터 이어 하기']);assert.deepEqual(marked(await card()),[]);
});

test('하는 도중에 끝내거나 건너뛰는 단추에만 confirm을 쓰고, 시작·기록·다음에는 쓰지 않는다',()=>{
 const C='src/presentation/components/',M=C+'minigames/',phone=read(M+'common/PhonePlayClass.tsx'),stretch=read(M+'StretchTimer.tsx'),show=read(M+'common/ExpressionActivityLayout.tsx'),screen=read('src/presentation/ClassScreenPage.tsx'),page=read('src/presentation/GamePlayPage.tsx'),again=read(C+'LessonAgainCard.tsx'),round=read(C+'LessonRound.tsx'),bar=read(C+'TodayLessonBar.tsx');
 // 휴대폰 놀이 반 전체 화면: 규칙의 시작, 안내의 '바로 시작', 과제를 하는 중(한 번 더), 멈췄을 때 이어서, 기록.
 assert.match(phone,/teacher&&phase==='rules'\?<button data-step-next[^\n]*<StartLabel\/>/);
 assert.match(phone,/onClick=\{\(\)=>\{setElapsed\(duration\);\}\} data-step-next=\{phase==='active'\?'confirm':''\}/);
 assert.match(phone,/data-step-next=\{paused\?'':undefined\} onClick=\{\(\)=>\{if\(paused\)unlockAudio\(\)/);
 assert.match(phone,/<button data-step-next className="pp-primary" onClick=\{\(\)=>record\('all'\)\}>/);
 // 스트레칭과 표현 활동: 하는 중의 건너뛰기만 한 번 더.
 assert.match(stretch,/nextPose\(false\);\}\} data-step-next="confirm">/);assert.equal(stretch.split('data-step-next="confirm"').length,2);
 assert.match(stretch,/onClick=\{resume\} data-step-next>/);assert.match(stretch,/finish\(true\)\} data-step-next>/);
 assert.match(show,/onClick=\{handleNextStep\}\s*data-step-next="confirm"/);assert.equal(show.split('data-step-next="confirm"').length,2);assert.match(show,/onClick=\{handleFinishRubric\}\s*data-step-next\s/);
 assert.match(page,/<button type="button" data-step-next className="game-prepare-start"/);
 // 공·도구 수업 화면: 시작만. 시계가 가는 동안의 '멈춤'에는 달지 않는다(막대가 한 번 더 묻는다).
 assert.equal(screen.split('data-step-next').length,3);assert.doesNotMatch(screen,/data-step-next[^>]*>멈춤/);
 // 결과 카드는 크게 보이는 단추 하나만.
 assert.match(again,/data-step-next=\{big\?'':undefined\}/);
 assert.match(round,/data-lesson-again data-step-next=\{enough\?undefined:''\}/);assert.match(round,/data-lesson-next="round" data-step-next=\{enough\?'':undefined\}/);
 // 수업 막대: 활동을 마치기 전에는 한 번 더. 한 데까지 기록할 수 있으면 창으로 또 묻지 않고, 묻는 창의 '다음 ▶'에도 표시가 있다.
 assert.match(bar,/data-step-next=\{quiet\?STEP_CONFIRM:''\} data-lesson-next="bar">/);assert.match(bar,/data-step-next data-lesson-next="sure">/);
 assert.match(bar,/if\(justMoved\(\)\)return;\s*\/\/[^\n]*\s*if\(stepConfirmed\(\)&&mine\?\.record\)\{goNext\(\);return;\}/);
});

test('안내에 한 줄로 적고, 지키지 못할 약속은 적지 않는다',async()=>{
 const {TeacherQuickGuideBody}=await import('../src/presentation/components/TeacherQuickGuide'),line='스페이스나 발표용 리모컨의 다음 단추로 넘어가요';
 const guide=textOf(await renderHtml(createElement(TeacherQuickGuideBody,{kind:'lesson'}))),manual=read('src/presentation/Manual.tsx');
 for(const text of [guide,manual])assert.equal(text.split(line).length,2);
 assert.match(textOf(await renderHtml(createElement(TeacherQuickGuideBody,{kind:'game'}))),/스페이스나 발표용 리모컨의 다음 단추도 돼요/);
 for(const text of [guide,manual])assert.doesNotMatch(text,/40분에 \d+번|\d+번만 누르면/);
});
