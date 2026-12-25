import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeQuestRound, QUEST_IDS, QUEST_META, safeRoute } from '../src/domain/movementQuests';
import type { QuestId } from '../src/domain/movementQuests';
import { RETIRED_REPLACEMENTS } from '../src/domain/gameLifecycle';

const base=process.argv[2]||'http://127.0.0.1:5173';
const teamMode=process.env.TEST_TEAM==='1';
// 은퇴해 다른 놀이로 이어지는 활동(안내 화면만 나온다)은 빼고 돈다.
const ids=(process.argv[3]?.split(',')||QUEST_IDS.filter(id=>!RETIRED_REPLACEMENTS[id])) as QuestId[];
const out=path.resolve(process.env.TEST_OUTPUT_DIR||'test-results/quest-rollout');mkdirSync(out,{recursive:true});
const report:{base:string;cases:unknown[];errors:string[];writes:string[]}={base,cases:[],errors:[],writes:[]};
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
try{
 for(const width of (process.env.TEST_WIDTHS?.split(',').map(Number)||[390,1024])){
  const context=await browser.newContext({viewport:{width,height:width===390?844:768},hasTouch:true,reducedMotion:'reduce'});
  await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if((u.hostname.endsWith('.supabase.co')||u.pathname.startsWith('/api/'))&&!['GET','HEAD','OPTIONS'].includes(r.method())){report.writes.push(u.pathname);return route.abort();}
   return route.continue();
  });
  for(const id of ids){
   // 쉬운 방법의 이름과 함께할 인원은 활동마다 다르다(책상 활동 네 가지는 자기 이름과 최소 인원이 있다).
   const meta=QUEST_META[id],easy=meta.easyLabel??'앉아서 팔 동작으로 참여하기',most=meta.maxPlayers??4,least=meta.minPlayers??2,start=Math.min(meta.startPlayers??Math.max(3,least),most);
   const settings={gentle:true,seated:width===1024,practice:true,players:start};
   const page=await context.newPage();page.on('pageerror',e=>report.errors.push(id+': '+e.message));
   await page.clock.install();
   const phase=(p:string)=>page.locator(`[data-quest][data-phase="${p}"]`).waitFor();
   const button=(name:string)=>page.getByRole('button',{name,exact:true});
   // 놀이 주소는 이제 바로 작전 소개(intro)로 열린다. 예전 준비 화면('시작 · 바로 시작')이 나오는 경로에서만 그 단추를 누른다.
   const enterIntro=async()=>{
    const intro=page.locator('[data-quest][data-phase="intro"]'),prep=button('시작 · 바로 시작');
    await intro.or(prep).first().waitFor();
    if(!await intro.count()&&await prep.count())await prep.click();
    if(await button('기본 활동 시작').count())await button('기본 활동 시작').click();
    await phase('intro');
   };
   const tick=async()=>{await page.clock.runFor(250);await page.waitForFunction(()=>Number(document.querySelector('[data-quest]')?.getAttribute('data-active-ms'))>0);};
   const finish=async(practice:boolean)=>{
    let answer:string[]=[];
    const ph=await page.locator('[data-quest]').getAttribute('data-phase');
    if(ph==='preview'){
     // 기억할 순서는 그림 칸(.mq-preview-tiles)으로 보여 주고, 전체 순서는 그 칸의 이름(aria-label)에 있다.
     answer=(await page.locator('.mq-preview-tiles').getAttribute('aria-label'))!.replace(/^기억할 순서: /,'').split(' → ');
     // 미리 보기 길이는 설정마다 다르다(천천히: 7초). 한 번에 크게 넘기면 카운트다운(3초)까지 지나치므로 0.5초씩 넘긴다.
     await tick();for(let i=0;i<40&&await page.locator('[data-quest]').getAttribute('data-phase')==='preview';i++)await page.clock.fastForward(500);await phase('countdown');
    }
    await tick();await page.clock.fastForward(3100);await phase('active');await tick();
    if(id==='stopwatch'&&!practice){
     const target=Number((await page.locator('.mq-signal p').innerText()).match(/(\d+)초/)![1]);
     const active=Number(await page.locator('[data-quest]').getAttribute('data-active-ms'));
     await page.clock.fastForward(Math.max(0,target*1000-active));await button('목표 시간이 된 것 같아요').click();
    }else await page.clock.fastForward(300000);
    await phase('record');return answer;
   };
   try{
    const response=await page.goto(base+(teamMode?'/play/':'/solo/play/')+id,{waitUntil:'networkidle'});assert.equal(response?.status(),200);
    await enterIntro();
    assert.equal(await page.locator('.mq-heading h1').innerText(),meta.name);
    // 이 활동만의 안전 약속은 접힌 칸을 열지 않아도 시작 화면에 모두 보인다.
    for(const line of meta.safety??[])assert(await page.locator('[data-quest-safety]').filter({hasText:line}).isVisible(),`${id}: ${line}`);
    if(teamMode&&meta.team){
     if(await page.locator('.mq-setup-options:not([open]) summary').count())await page.locator('.mq-setup-options summary').click();
     const people=page.getByLabel('함께할 인원');
     assert.deepEqual(await people.locator('option').evaluateAll(options=>options.map(o=>Number((o as HTMLOptionElement).value))),Array.from({length:most-least+1},(_,i)=>least+i),`${id}: 고를 수 있는 인원`);
     assert.equal(Number(await people.inputValue()),Math.min(Math.max(3,least),most),`${id}: 처음 골라 둔 인원`);
     await people.selectOption(String(most));
    }
    // 앉아서 하기는 '참여 방법 바꾸기' 접힌 칸 안에 있다.
    if(width===1024){if(await page.locator('.mq-setup-options:not([open]) summary').count())await page.locator('.mq-setup-options summary').click();await page.getByLabel(easy,{exact:true}).check();assert((await page.locator('.mq-setup-options').innerText()).includes(meta.alternative),`${id}: 쉬운 방법 안내`);}
    await page.getByRole('button',{name:/^(시작 · 작전 고르기|작전 고르고 시작)$/}).first().click();
    const choose=async(round:number)=>{
     const plan=makeQuestRound(id,round,settings);
     const c=plan.choices.find(c=>(!plan.decision||c.id===plan.decision.answer)&&(!c.path||safeRoute(c.path,plan.blocked!)))!;
     if(plan.decision&&round===0){
      const wrong=plan.choices.find(c=>c.id!==plan.decision!.answer)!;
      await page.getByRole('button',{name:new RegExp('^'+wrong.label)}).click();
      assert(await page.locator('.mq-primary').isDisabled());await page.getByRole('alert').waitFor();
     }
     await page.getByRole('button',{name:new RegExp('^'+c.label)}).click();
    };
    await choose(0);await button('짧게 연습하기 (점수 없음 · 고르고 싶을 때만)').click();await finish(true);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('physical_player_profile')),null);
    await button('연습 마치고 작전으로').click();
    for(let round=0;round<3;round++){
     await phase('plan');await choose(round);await button('작전 시작 · 기기 내려놓기').click();
     const answer=await finish(false);
     assert.equal(await page.evaluate(()=>sessionStorage.getItem('physical_player_profile')),null,'no auto award');
     for(const value of answer)await button(value).click();
     const reflection=makeQuestRound(id,round,settings).reflection;
     if(reflection&&width===390)await button(reflection.options[0]).click();
     await button(`달성했어요 · ${round===2?'원정 마치기':'다음 작전'}`).click();
    }
    await page.locator('.game-result-overlay').waitFor();
    const profile=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('physical_player_profile')!));
    assert.equal(profile.totalPlays,1);assert.equal(profile.recentGames[0].score,300);assert.equal(profile.recentGames[0].gameType,id);
    if(teamMode&&meta.team)assert.match(profile.recentGames[0].details.metrics['참여 방식'],new RegExp(`^${most}명`));
    assert(profile.recentGames[0].details.metrics['활동 선택'].startsWith(width===1024?meta.easyLabel??'앉아서':meta.easyLabel?'기본 방법':'서서'),`${id}: 활동 선택`);
    if(makeQuestRound(id,0,settings).reflection){if(width===390)assert(profile.recentGames[0].details.metrics['느낌 돌아보기']);else assert(!profile.recentGames[0].details.metrics['느낌 돌아보기']);}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===390)await page.screenshot({path:path.join(out,id+'-result.png'),fullPage:true});
    await button('다시 하기').click();await enterIntro();
    assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('physical_player_profile')!).totalPlays),1);
    report.cases.push({id,width,status:'pass'});console.log('PASS',id,width);
   }catch(e){await page.screenshot({path:path.join(out,id+'-failure.png'),fullPage:true});throw e;}
   finally{await page.close();}
  }
  await context.close();
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.writes,[]);
 writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.cases.length}));
}finally{await browser.close();}
