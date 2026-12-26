import {chromium,type Page} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {makeQuestRound,safeRoute} from '../src/domain/movementQuests';
import {DOUBLE_PRESS_MS} from '../src/application/doublePress';
// Browser → request → response contract tests. All classroom/Auth responses are
// isolated fixtures; this script never writes to the operational database.
const base=process.argv[2]||'http://127.0.0.1:4173',out=path.resolve(process.env.TEST_OUTPUT_DIR||'test-results/journeys/classroom-local');fs.mkdirSync(out,{recursive:true});
if(!new URL(base).hostname.match(/^(127\.0\.0\.1|localhost)$/))throw Error('Fixture authentication is only allowed on loopback.');
const browser=await chromium.launch({...(process.env.BROWSER_CHANNEL&&process.env.BROWSER_CHANNEL!=='chromium'?{channel:process.env.BROWSER_CHANNEL}:{}),headless:true}),report:{cases:unknown[];errors:string[];unhandled:string[]}={cases:[],errors:[],unhandled:[]};
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true});
// 누른 뒤 가짜 서버에 닿을 때까지 기다렸다가 확인한다(느린 기기에서는 누르기가 끝난 때가 요청이 닿은 때보다 빠르다).
const settled=async(p:Page,check:()=>boolean)=>{for(let i=0;i<100&&!check();i++)await p.waitForTimeout(50);};
try{for(const teacherWidth of [390,1440]){
 const studentWidth=teacherWidth===390?1440:390,roomId=randomUUID(),groupId=randomUUID(),teacherId=randomUUID(),templateId=randomUUID(),missionId=randomUUID();
 let created=false,scoreCalls=0,cloud:{payload:unknown;updatedAt:string|null}={payload:null,updatedAt:null};const actions=new Set<string>();
 const room:any={id:roomId,name:'갈림길 보급 작전',teacher_id:teacherId,status:'waiting',pin_code:'12345678',template_id:templateId,global_time_modifier:2100,setup_minutes:40,goal_percent:75,created_at:new Date().toISOString(),started_at:null};
 const group:any={id:groupId,room_id:roomId,group_name:'1모둠',score:0,completed_missions:[],pending_missions:[],stats:{}};
 const template={id:templateId,name:room.name,buttons:[{id:missionId,gameType:'zigzag',title:room.name+' 활동 완료',desc:'게임을 마치고 결과를 확인해요.',requires_approval:true,amount:10,cooldown:0}]};
 const roster:any[]=[];
 const contexts=await Promise.all([teacherWidth,studentWidth].map(width=>browser.newContext({viewport:{width,height:900},hasTouch:width<700,reducedMotion:'reduce'})));
 for(const context of contexts){
  await context.route('**/api/teacher?**',async route=>route.fulfill({json:new URL(route.request().url()).searchParams.get('action')==='status'?{authenticated:true,configured:true,aiReady:false,localSetup:false}:{authorized:true}}));
  await context.route('**/*.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url()),body=req.postDataJSON()||{},headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
   const reply=(json:any,status=200)=>route.fulfill({json,status,headers});if(req.method()==='OPTIONS')return reply({});
   if(u.pathname.startsWith('/auth/')){const user={id:teacherId,aud:'authenticated',role:'authenticated',email:'',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};const token=['e30',Buffer.from(JSON.stringify({sub:teacherId,exp:Math.floor(Date.now()/1000)+86400})).toString('base64url'),'fixture'].join('.');return reply(u.pathname.endsWith('/user')?user:{access_token:token,refresh_token:'fixture',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user});}
   if(u.pathname.includes('/rpc/')){const rpc=u.pathname.split('/').at(-1);
    // 익명 활동 횟수: 활동 번호 하나만 보내는지 확인하고 받아 준다(학생·점수 정보가 섞이면 실패).
    if(rpc==='count_activity_play'){assert.deepEqual(Object.keys(body),['activity']);assert.match(String(body.activity),/^[a-zA-Z0-9_-]{1,80}$/);return reply({});}
    // 계정 자동 보관: 반 기록 보관본만 받는다(학생 정보가 섞이면 실패).
    if(rpc==='teacher_class_records'){if(body.next_payload){assert.deepEqual(Object.keys(body.next_payload).sort(),['classes','current','kind','savedAt','version']);cloud={payload:body.next_payload,updatedAt:new Date().toISOString()};}return reply(cloud);}
    if(rpc==='create_guided_classroom'){assert.equal(body.game_type,'zigzag');assert.equal(body.group_count,1);assert.equal(body.lesson_minutes,40);created=true;return reply(room);}
    if(rpc==='get_classroom_invites')return reply([{group_name:'1모둠',code:'fixture',short_pin:'2468'}]);
    if(rpc==='get_classroom_device_codes')return reply({board_code:'fixture-board',recovery_code:'fixture-recovery'});
    if(rpc==='get_classroom_roster')return reply(roster);
    if(rpc==='join_classroom_short_pin_profile'||rpc==='join_classroom_invite_profile'){if(body.entry_pin&&body.entry_pin!=='2468')return reply({error:'invalid_pin'});roster.push({group_id:groupId,student_number:body.student_number,nickname:body.nickname});return reply({room_id:roomId,group_id:groupId,group_name:'1모둠'});}
    if(rpc==='get_my_classroom_profile')return reply(roster[0]||null);
    if(rpc==='set_classroom_help'){group.help_requested_at=body.requesting?new Date().toISOString():null;return reply(true);}
    // 점수는 submit_classroom_score로 낸다(교사 확인을 끄면 바로 반영). 같은 action_id는 한 번만 센다.
    if(rpc==='submit_classroom_score'){scoreCalls++;if(!actions.has(body.action_id)){actions.add(body.action_id);group.score+=body.amount;}return reply({state:'saved'});}
    if(rpc==='classroom_operations')return reply(body.operation==='status'?{reviewScores:false,maxPoints:10000}:true);
    if(rpc==='review_classroom_score'||rpc==='activity_review_records')return reply([]);
    if(rpc==='increment_classroom_score'){scoreCalls++;if(!actions.has(body.action_id)){actions.add(body.action_id);group.score+=body.amount;}return reply(true);}
    if(rpc==='save_guided_reflection'){group.stats.guided_reflections={[missionId]:body.choice};return reply(true);}
    if(rpc==='submit_classroom_mission'){group.completed_missions=[missionId];return reply(true);}
    report.unhandled.push(rpc||'unknown');return reply(false,400);
   }
   const table=u.pathname.split('/').at(-1);if(req.method()==='PATCH'){const target=table==='game_rooms'?room:group;Object.assign(target,body);return reply([target]);}
   if(table==='game_rooms')return reply(u.searchParams.has('id')?room:created?[room]:[]);
   if(table==='room_groups')return reply(u.searchParams.has('id')?{completed_missions:group.completed_missions}:[group]);
   if(table==='mission_templates')return reply(u.searchParams.has('id')?template:[template]);
   report.unhandled.push(u.pathname);return reply(null,400);
  });
  await context.routeWebSocket('**/realtime/**',ws=>{ws.onMessage(data=>{try{const m=JSON.parse(String(data));if(m.event==='phx_join'||m.event==='heartbeat')ws.send(JSON.stringify({...m,event:'phx_reply',payload:{status:'ok',response:{postgres_changes:[]}}}));}catch{/* Non-JSON WebSocket heartbeat. */}});});
 }
 const teacher=await contexts[0].newPage(),student=await contexts[1].newPage();for(const p of [teacher,student]){p.setDefaultTimeout(12000);p.on('pageerror',e=>report.errors.push(e.message));}
 // round 176: 수업 방식 고르기 화면(/start-lesson)을 없앴다. 선생님은 처음 화면의 '수업 시작' → 오늘 수업 → '모둠 폰으로 하기'로 수업방을 만든다.
 await teacher.goto(base+'/');await teacher.locator('[data-home-door="lesson"]:visible').click();await teacher.waitForURL(u=>u.pathname==='/today'&&u.searchParams.get('new')==='1');
 await teacher.getByRole('link',{name:'📱 모둠 폰으로 하기',exact:true}).click();await teacher.waitForURL(/\/teacher\/setup$/);await teacher.getByRole('heading',{name:'모둠 폰 수업',exact:true}).waitFor();
 // 잘못 눌렀으면 뒤로 가기로 오늘 수업에 돌아갈 수 있다.
 await teacher.locator('a.icon-toolbar-action').filter({hasText:'오늘 수업'}).click();await button(teacher,'▶ 수업 시작').waitFor();assert.equal(new URL(teacher.url()).pathname,'/today');await teacher.goBack();await teacher.waitForURL(/\/teacher\/setup$/);
 // round 178: 목록에는 모둠마다 폰 한 대로 하는 활동만 나온다. 다른 활동은 목록 아래 단추를 한 번 눌러 찾는다.
 await teacher.getByRole('searchbox').fill('갈림길');assert.equal(await teacher.locator('[data-game-card="zigzag"]').count(),0);await teacher.getByRole('button',{name:/^모둠 폰이 아닌 활동도 보기 \(\d+개\)$/}).click();await teacher.locator('[data-game-card="zigzag"]').getByRole('button',{name:'이 활동 선택',exact:true}).click();await teacher.getByLabel(/^모둠 수/).selectOption('1');await teacher.getByLabel(/^활동 시간 \(분\)/).fill('40');assert(await button(teacher,'수업방 만들기').isDisabled());await teacher.getByRole('checkbox',{name:/참여 의사를 확인했습니다/}).check();await teacher.getByLabel(/^활동 시간 \(분\)/).fill('0');assert(await button(teacher,'수업방 만들기').isDisabled());await teacher.getByLabel(/^활동 시간 \(분\)/).fill('40');await button(teacher,'수업방 만들기').click();await teacher.getByRole('img',{name:'1모둠 입장 QR',exact:true}).waitFor();
 // round 176: 학생은 처음 화면에서 한 번에 입장 화면으로 가고, 비밀번호가 없는 학생의 혼자 5분 코스(전에는 처음 화면에 있던 링크)는 그 화면에 있다.
 await student.goto(base+'/');await student.locator('[data-home-door="student"]:visible').click();await student.waitForURL(/\/lobby$/);const alone=student.locator('[data-lobby-solo]');await alone.waitFor();
 // 그 링크는 비밀번호 칸 바로 다음에 누를 것이고(번호판을 지나 내려가지 않게), 390x844 폰에서도 첫 화면 안에 들어온다.
 await student.setViewportSize({width:studentWidth,height:844});await student.evaluate(()=>document.fonts.ready);
 const place=await student.evaluate(()=>{const pin=document.querySelector<HTMLElement>('.student-pin-input')!,solo=document.querySelector<HTMLElement>('[data-lobby-solo]')!,press=[...document.querySelectorAll<HTMLElement>('a[href],button,input')].filter(e=>e.offsetParent),a=pin.getBoundingClientRect(),b=solo.getBoundingClientRect();return {next:press[press.indexOf(pin)+1]===solo,pinBottom:a.bottom,left:b.left,top:b.top,right:b.right,bottom:b.bottom,scrolled:scrollY};}),said=JSON.stringify(place);
 assert(place.next&&place.top>=place.pinBottom,`the solo link comes right after the password box ${said}`);assert(place.bottom-place.top>=44&&place.left>=0&&place.right<=studentWidth,`the solo link is a full tap target ${said}`);assert(place.scrolled===0&&place.bottom<=844,`the solo link is in the first screen ${said}`);
 await student.setViewportSize({width:studentWidth,height:900});// 같은 자리를 바로 또 누른 것(두 번 튄 누름)은 세지 않는다. 처음 화면의 '학생 들어가기'와 이 링크가 가까워, 두 번 누른 학생이 혼자 코스로 새지 않는다. 0.5초가 지나 읽고 누르면 넘어간다.
 await student.waitForTimeout(DOUBLE_PRESS_MS);await alone.click();await student.waitForURL(/\/solo\/today$/);await student.locator('[data-solo-step]').first().waitFor();
 // round 178: 비밀번호가 틀리면 그 칸 바로 아래에서 알려 주고 그 칸으로 돌아간다. 다시 적으면 안내가 사라지고 고른 번호는 남는다.
 await student.goto(base+'/lobby');await student.getByLabel('모둠 비밀번호 (숫자 4개)',{exact:true}).fill('1357');await student.getByRole('button',{name:'12번',exact:true}).click();await button(student,'들어가기').click();await student.locator('#student-pin-error').waitFor();
 const wrong=await student.evaluate(()=>{const pin=document.querySelector<HTMLElement>('.student-pin-input')!,said=document.querySelector<HTMLElement>('#student-pin-error')!,a=pin.getBoundingClientRect(),b=said.getBoundingClientRect();return {gap:b.top-a.bottom,seen:b.top>=0&&b.bottom<=innerHeight,focus:document.activeElement===pin,text:said.textContent??'',others:document.querySelectorAll('.student-entry-error').length};});
 assert(wrong.gap>=0&&wrong.gap<24&&wrong.seen&&wrong.focus&&wrong.others===0&&/모둠 비밀번호가 맞지 않거나/.test(wrong.text),`the wrong-password note sits right under the password box ${JSON.stringify(wrong)}`);
 await student.keyboard.type('2468');await student.locator('#student-pin-error').waitFor({state:'detached'});assert.equal(await student.getByRole('button',{name:'12번',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(roster.length,0);
 await student.goto(base+'/lobby?pin=2468');{const n=String('12');if(Number(n)>30)await student.getByRole('button',{name:'31번부터 더 보기'}).click();await student.getByRole('button',{name:n+'번',exact:true}).click();}await student.getByRole('button',{name:/별명 바꾸기/}).click();await student.getByLabel('별명 (2~12자)',{exact:true}).fill('검증대원');await button(student,'들어가기').click();await student.waitForURL('**/mobile/**');await student.getByText(/선생님/).first().waitFor();
 // 수업방을 만들면 학생 들어가기 QR이 화면을 덮어 크게 뜨고, 그 안의 '▶ 수업 시작'으로 바로 시작한다.
 await teacher.getByRole('dialog',{name:'학생 들어가기 발표 화면'}).waitFor();await button(teacher,'▶ 수업 시작').click();await teacher.getByRole('dialog',{name:'학생 들어가기 발표 화면'}).waitFor({state:'detached'});await student.reload();await button(student,'게임 시작 →').waitFor();await button(student,'🙋 선생님, 도움이 필요해요').click();await settled(student,()=>!!group.help_requested_at);assert(group.help_requested_at);await teacher.reload();await button(teacher,'도움 완료').click();await settled(teacher,()=>group.help_requested_at===null);assert.equal(group.help_requested_at,null);
 await button(teacher,'일시정지').click();await student.reload();await student.getByText('수업 일시 정지',{exact:true}).waitFor();await button(teacher,'수업 이어가기').click();await student.reload();await button(student,'게임 시작 →').click();await student.clock.install();await student.getByRole('button',{name:/^(시작 · 작전 고르기|작전 고르고 시작)$/}).first().click();
 const select=async(r:number)=>{const plan=makeQuestRound('zigzag',r,{gentle:true,seated:false,practice:true,players:3});const c=plan.choices.find(c=>!c.path||safeRoute(c.path,plan.blocked!))!;await student.getByRole('button',{name:new RegExp('^'+c.label)}).click();};
 const run=async()=>{await student.clock.runFor(250);await student.clock.fastForward(3100);await student.locator('[data-phase="active"]').waitFor();await student.clock.runFor(250);await student.clock.fastForward(50000);await student.locator('[data-phase="record"]').waitFor();};
 await select(0);await button(student,'짧게 연습하기 (점수 없음 · 고르고 싶을 때만)').click();await run();assert.equal(group.score,0);await button(student,'연습 마치고 작전으로').click();for(let r=0;r<3;r++){await select(r);await button(student,'작전 시작 · 기기 내려놓기').click();await run();await button(student,`달성했어요 · ${r===2?'원정 마치기':'다음 작전'}`).click();}
 await student.locator('.game-result-overlay').waitFor();await student.clock.runFor(1000);await button(student,'모둠으로').click();const choices=student.locator('fieldset button');await choices.first().waitFor();await choices.first().click();await student.clock.runFor(1000);await student.getByText('선생님 화면에 저장했어요.',{exact:true}).waitFor();assert.equal(group.score,300);assert.equal(scoreCalls,1);assert.deepEqual(group.completed_missions,[missionId]);
 await button(student,'내 기록 확인').click();await student.locator('[data-game-record="zigzag"]').waitFor();await student.getByRole('link',{name:'모둠으로',exact:true}).click();await button(student,'다시 도전하기 →').waitFor();assert.equal(scoreCalls,1);await teacher.reload();await teacher.getByText('등록된 모둠 1개 · 완료 모둠 1개',{exact:true}).waitFor();await teacher.locator('summary').filter({hasText:'모둠별 오늘의 회고'}).click();await teacher.getByText('아직 응답 없음',{exact:true}).waitFor({state:'hidden'});await teacher.locator('summary').filter({hasText:'모둠 점수와 추가 도구'}).click();await button(teacher,'수업 종료하기').click();await button(teacher,'수업 종료 확정').click();await teacher.getByRole('heading',{name:'오늘 수업 한눈에',exact:true}).waitFor();await teacher.screenshot({path:path.join(out,'teacher-'+teacherWidth+'.png'),fullPage:true});await student.reload();await student.getByRole('button',{name:'처음으로 돌아가기',exact:true}).waitFor();await student.getByText('오늘 수업이 끝났어요. 선생님의 마무리 안내를 들어요.',{exact:true}).waitFor();await button(student,'내 기록 확인').click();await student.locator('[data-game-record="zigzag"]').waitFor();await student.getByRole('link',{name:'모둠으로',exact:true}).click();await button(student,'처음으로 돌아가기').waitFor();assert.equal(group.score,300);assert(await teacher.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await teacher.goto(base+'/teacher/setup?game=zigzag');await teacher.getByLabel(/^모둠 수/).waitFor();assert.equal(await teacher.getByRole('searchbox').count(),0);report.cases.push({teacherWidth,studentWidth,status:'pass',score:group.score,scoreCalls,flow:'search → prepare/validate → PIN → wait → help → pause/resume → practice → complete → group return → reflection → teacher results → end'});for(const c of contexts)await c.close();console.log('PASS classroom fixture journey',teacherWidth,studentWidth);
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.unhandled,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...report,boundary:'isolated API fixtures; no live database writes'},null,2));
}catch(error){let i=0;for(const c of browser.contexts())for(const p of c.pages())await p.screenshot({path:path.join(out,`failure-${i++}.png`),fullPage:true}).catch(()=>{});console.error('failure screenshots:',out);throw error;}finally{await browser.close();}
