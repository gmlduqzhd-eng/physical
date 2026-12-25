// r178: 수업 도구는 제목과 도구 단추만, 학생 들어가기는 비밀번호 칸 → 번호판 → 들어가기만 둔다. 다시 늘어나지 않게 센다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {cssOf,isControl,linksOf,nodesOf,openPart,renderPage,styleOf,type HtmlNode} from './home-for-test';
import {CLASS_TOOLS,TOOL_GROUPS} from '../src/domain/classTools';
import {FEATURE_SHORTCUTS} from '../src/domain/featureShortcuts';
import {SCREEN} from '../src/domain/glossary';
import {MORE_LINKS} from '../src/domain/moreLinks';
import {routeTitle} from '../src/domain/routeTitles';

// 화면 파일은 스타일 파일을 함께 부르므로, 그림용 도우미가 준비된 다음에 연다.
const {ClassTools}=await import('../src/presentation/ClassTools'),{Lobby}=await import('../src/presentation/Lobby'),{QuickJoin}=await import('../src/presentation/QuickJoin'),{StudentNumberPad}=await import('../src/presentation/components/StudentNumberPad');
const read=(path:string)=>readFileSync(path,'utf8');
/** 숨긴 칸([hidden])과 머리글·바닥글은 빼고, 그 화면에서 보이는 것만. */
const bodyOf=(page:readonly HtmlNode[])=>page.filter(n=>![n,...n.parents].some(p=>'hidden' in p.attrs||p.tag==='header'||p.tag==='footer'));
const open=async(path:string)=>bodyOf(nodesOf(await renderPage(createElement(ClassTools),path)));
const list=await open('/tools');

// ── 수업 도구 목록 ─────────────────────────────────────

test('수업 도구: 제목 → 시간 묶음(타이머가 첫 칸) → 나머지 묶음',()=>{
 assert.deepEqual(list.filter(n=>n.tag==='h1').map(n=>n.text),[SCREEN.tools]);
 assert.deepEqual(list.filter(n=>n.tag==='h2').map(n=>n.text),['시간 · 기록','모둠 활동','뽑기 · 나누기']);
 const controls=list.filter(isControl);
 assert.deepEqual([/^⏳ 타이머 /.test(controls[0].text),controls[0].attrs.href],[true,'/tools?tool=timer'],'제목 다음에 누를 것은 타이머');
 assert.ok(list.findIndex(n=>n.tag==='h1')<list.indexOf(controls[0]));
});

test('수업 도구 목록에는 도구 단추만 있다: 열두 칸이고, 다른 화면으로 가는 상자·소개 문장은 없다',()=>{
 assert.equal(CLASS_TOOLS.length,12);
 assert.deepEqual(linksOf(list),CLASS_TOOLS.map(t=>`/tools?tool=${t.id}`),'도구 말고 다른 화면은 머리글 더보기 목록에 적어 주세요(domain/moreLinks.ts)');
 assert.equal(list.filter(isControl).length,12);
 // '인터넷 없이 쓰기 준비'는 쓸 수 있는 기기에서만 도구 아래에 나온다(처음 그릴 때는 없다). 그 밖의 문장은 두지 않는다.
 assert.deepEqual(list.filter(n=>n.tag==='p').map(n=>n.text),[]);
 assert.equal(TOOL_GROUPS.some(g=>'hint' in g),false);
 // 넓은 화면의 칸에만 보이는 설명은 한 문장, 두세 줄 안이다.
 for(const t of CLASS_TOOLS)assert.ok(t.summary.length<=36&&!/[.] ./.test(t.summary),`${t.label}: ${t.summary}`);
});

test('수업 도구에서 뺀 기록·계획·인쇄·종목 화면은 더보기 목록에 한 번씩 있다',()=>{
 for(const to of ['/class-progress','/journey','/week','/print','/sports'])assert.equal(MORE_LINKS.filter(l=>l.to===to).length,1,to);
 // 학기 정리 상자는 우리 반 기록 안의 탭이다.
 assert.match(read('src/presentation/ClassProgressPage.tsx'),/setParams\(\{tab:'term'\},\{replace:true\}\)\} data-tab-term>/);
});

// ── 도구 하나를 연 화면 ─────────────────────────────────

test('도구 열두 개는 예전 주소 그대로 열리고, 그 도구만 보인다',async()=>{
 for(const t of CLASS_TOOLS){
  const page=await open(`/tools?tool=${t.id}`);
  assert.deepEqual(page.filter(n=>n.tag==='h1').map(n=>n.text),[`${t.icon} ${t.label}`],t.id);
  assert.deepEqual(page.filter(n=>'data-tool-panel' in n.attrs).map(n=>n.attrs['data-tool-panel']),[t.id]);
  // 다른 도구로 가는 길은 목록과 같은 차례다(넓은 화면은 단추 줄, 휴대폰은 고르기 상자).
  const tabs=page.find(n=>n.classes.includes('tools-tabs'))!,select=page.find(n=>n.classes.includes('tools-switch'))!;
  assert.deepEqual(page.filter(n=>n.tag==='button'&&n.parents.includes(tabs)).map(n=>n.text),CLASS_TOOLS.map(x=>`${x.icon} ${x.label}`),t.id);
  assert.deepEqual(page.filter(n=>n.tag==='option'&&n.parents.includes(select)).map(n=>n.attrs.value),CLASS_TOOLS.map(x=>x.id),t.id);
  // 제목 아래에 소개 문장을 두지 않는다. 쓰는 법은 도구 칸 안에서 한 번만 말한다.
  assert.equal(page.some(n=>n.tag==='p'&&n.text===t.summary),false,t.id);
 }
});

test('도구를 연 화면의 뒤로 가기는 수업 도구 목록이고, 모르는 도구 주소는 목록을 보여 준다',async()=>{
 const back=nodesOf(await renderPage(createElement(ClassTools),'/tools?tool=timer')).filter(n=>n.tag==='a'&&n.attrs.href==='/tools');
 assert.deepEqual(back.map(n=>n.attrs.title),[SCREEN.tools]);
 assert.deepEqual(linksOf(await open('/tools?tool=nope')),linksOf(list));
});

test("시간을 재는 도구의 이름은 어디서나 '타이머'다(경기 기록을 재는 레이스 시계는 그대로)",()=>{
 assert.equal(CLASS_TOOLS.find(t=>t.id==='timer')!.label,'타이머');assert.equal(CLASS_TOOLS.find(t=>t.id==='race')!.label,'레이스 시계');
 assert.equal(routeTitle('/tools',undefined,'?tool=timer'),'타이머 · 수업 도구 · 땀방울 원정대');
 // 예전 이름으로 찾아도 나온다.
 const found=FEATURE_SHORTCUTS.find(s=>s.id==='tool-timer')!;assert.match(found.title,/타이머/);assert.ok(found.keywords.includes('카운트다운'));
 // 화면에 나오는 글에는 예전 이름이 없다(주석은 뺀다).
 const shown=(source:string)=>source.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm,'');
 for(const file of ['src/presentation/ClassTools.tsx','src/domain/classTools.ts','src/presentation/components/PapsHelper.tsx','src/presentation/components/PeQuizBingo.tsx'])assert.doesNotMatch(shown(read(file)),/카운트다운|스톱워치|수업 시계/,file);
});

test('타이머 화면에서 색을 채운 단추는 시작 하나다(고른 시간은 ✓와 테두리로 알린다)',async()=>{
 const page=await open('/tools?tool=timer'),panel=page.find(n=>n.attrs['data-tool-panel']==='timer')!;
 assert.deepEqual(page.filter(n=>n.classes.includes('primary')&&n.parents.includes(panel)).map(n=>n.text),['▶ 시작']);
 assert.deepEqual(page.filter(n=>n.attrs['aria-pressed']==='true').map(n=>n.text),['✓ 1분']);
 assert.doesNotMatch(read('src/presentation/ClassTools.css'),/tools-presets/);
});

// ── 학생 들어가기 ──────────────────────────────────────

test('학생 들어가기: 제목 → 모둠 비밀번호 칸 → 번호판 → 들어가기, 안내 문장은 겹치지 않는다',async()=>{
 const page=bodyOf(nodesOf(await renderPage(createElement(Lobby),'/lobby')));
 const at=(what:(n:HtmlNode)=>boolean,name:string)=>{const all=page.filter(what);assert.equal(all.length,1,name);return page.indexOf(all[0]);};
 const order=[at(n=>n.tag==='h1','제목'),at(n=>n.classes.includes('student-pin-input'),'비밀번호 칸'),at(n=>n.classes.includes('snp-grid'),'번호판'),at(n=>n.classes.includes('snp-submit'),'들어가기')];
 assert.deepEqual([...order].sort((a,b)=>a-b),order);
 assert.equal(page[order[0]].text,SCREEN.join);assert.equal(page[order[3]].text,'들어가기');
 // 말로 된 안내는 칸 이름과 '내 번호를 눌러요'뿐이다. 말풍선·소개 줄·같은 말의 안내는 두지 않는다.
 assert.deepEqual(page.filter(n=>n.tag==='p'&&n.text&&!n.classes.includes('student-mode-switch')).map(n=>n.text),['내 번호를 눌러요']);
 assert.equal(page.some(n=>n.tag==='img'||n.classes.includes('mascot-hello')),false);
 assert.deepEqual(page.filter(n=>n.classes.includes('ui-btn--primary')).map(n=>n.text),['들어가기'],'채운 단추는 하나');
 // 이어갈 수업이 없으면 이어가기 단추도 없다. 비밀번호가 없는 학생의 길과 선생님용 칸은 그대로 있다.
 assert.equal(page.some(n=>/이어가기/.test(n.text)),false);
 assert.equal(page.filter(n=>'data-lobby-solo' in n.attrs).length,1);
 const fold=page.find(n=>n.tag==='details')!;
 assert.deepEqual(page.filter(n=>n.tag==='a'&&n.parents.includes(fold)).map(n=>[n.attrs.href,n.text]),[['/board',SCREEN.board],['/manual',SCREEN.manual],['/today',SCREEN.today],['/teacher/setup',SCREEN.teacher]]);
});

test('학생 들어가기: QR로 바꿔도, 다시 비밀번호로 돌아와도 들어가는 길은 하나만 보인다',async()=>{
 const lobby=await openPart('src/presentation/Lobby.tsx','Lobby',{path:'/lobby',globals:{window:{location:{search:'',origin:'http://localhost'}}}});
 const has=async(cls:string)=>(await lobby.page()).some(n=>n.classes.includes(cls));
 assert.deepEqual([await has('student-pin-input'),await has('snp')],[true,true]);
 await lobby.press(e=>e.type==='button'&&/QR을 찍어서/.test(JSON.stringify(e.props.children)));
 assert.deepEqual([await has('student-pin-input'),await has('snp')],[false,false]);
 await lobby.press(e=>e.type==='button'&&/QR 대신 비밀번호로/.test(JSON.stringify(e.props.children)));
 assert.deepEqual([await has('student-pin-input'),await has('snp')],[true,true]);
});

test('번호판: 고른 번호는 제목과 같은 줄에 알리고, 고르기 전에는 다른 말을 하지 않는다',async()=>{
 const pad=async(number:string,notice='')=>nodesOf(await renderPage(createElement(StudentNumberPad,{number,nickname:'',onNumberChange(){},onNicknameChange(){},notice})));
 const line=(page:readonly HtmlNode[])=>page.find(n=>n.classes.includes('snp-hint'));
 const before=await pad('');assert.equal(line(before)!.text,'');assert.equal(line(before)!.attrs['aria-live'],'polite','화면 읽기가 놓치지 않게 칸은 미리 있다');
 const after=line(await pad('12'))!;assert.equal(after.text,'12번을 골랐어요.');assert.ok(after.parents.at(-1)!.classes.includes('snp-head'));
 // 번호가 이미 있으면 그 알림이 번호판 바로 위에 온다.
 const taken=await pad('','7번은 벌써 누가 들어왔어요.');assert.equal(line(taken),undefined);
 const notice=taken.findIndex(n=>n.classes.includes('snp-notice'));assert.equal(taken[notice].text,'7번은 벌써 누가 들어왔어요.');assert.ok(notice<taken.findIndex(n=>n.classes.includes('snp-grid')));
});

test('번호판: 휴대폰에서 글씨를 키웠거나 별명이 있으면 고른 번호 줄을 미리 비워 두어, 누르는 순간 번호판이 밀리지 않는다',async()=>{
 const pad=async(number:string,nickname:string)=>nodesOf(await renderPage(createElement(StudentNumberPad,{number,nickname,onNumberChange(){},onNicknameChange(){}}))),css=cssOf('src/presentation/components/StudentNumberPad.tsx');
 for(const number of ['','12']){
  const hint=(await pad(number,'씩씩한바람돌이')).find(n=>n.classes.includes('snp-hint'))!;assert.equal(hint.text,number?'12번 · 씩씩한바람돌이':'');
  assert.deepEqual([styleOf(css,hint,'min-height').at({width:390,height:844}),styleOf(css,hint,'position').at({width:390,height:844})],['1.5em','static'],number);
 }
 assert.match(read('src/presentation/components/StudentNumberPad.css'),/@media\(max-width:480px\)\{\s*html:is\(\[data-text-scale="large"\],\[data-text-scale="xlarge"\]\) \.snp \.snp-hint,/);
});

test('QR로 들어온 화면도 번호를 누르라는 말은 번호판 제목 한 번만 한다',()=>{
 assert.doesNotMatch(read('src/presentation/QuickJoin.tsx'),/내 번호를 누르고 아래/);
 assert.match(read('src/presentation/Lobby.css'),/\.student-resume \.ui-btn\.ui-btn--lg\{font-size:15px\}/);
});

test('번호판: 360px 휴대폰에서 글씨를 가장 크게 해도 번호 한 칸이 44px보다 넓다',async()=>{
 const page=nodesOf(await renderPage(createElement(Lobby),'/lobby')),grid=page.find(n=>n.classes.includes('snp-grid'))!,css=cssOf('src/presentation/Lobby.tsx');
 const at=(what:string)=>styleOf(css,grid,what).at({width:360,height:740});
 // 카드 안쪽 폭은 가장 큰 글씨에서 246px이다(브라우저에서 잰 값). 다섯 칸과 사이 네 곳.
 assert.equal(at('grid-template-columns'),'repeat(5,minmax(0,1fr))');assert.equal(at('padding-inline'),'0');
 assert.ok((246-4*parseFloat(at('column-gap')!))/5>=44,at('column-gap'));
});

test('QR로 들어오는 화면도 같은 이름을 쓴다(동작은 그대로)',async()=>{
 const joined=nodesOf(await renderPage(createElement(QuickJoin),'/join?room=r1&group=1%EB%AA%A8%EB%91%A0'));
 assert.deepEqual(joined.filter(n=>n.tag==='h1').map(n=>n.text),['1모둠 들어가기']);
 assert.deepEqual(joined.filter(n=>n.classes.includes('snp-submit')).map(n=>n.text),['들어가기']);
 assert.deepEqual(joined.filter(n=>n.tag==='a'&&n.attrs.href==='/lobby').map(n=>n.attrs.title),[SCREEN.join]);
 const empty=nodesOf(await renderPage(createElement(QuickJoin),'/join'));
 assert.deepEqual(empty.filter(n=>n.tag==='h1').map(n=>n.text),[SCREEN.join]);
 assert.deepEqual(empty.filter(n=>n.classes.includes('ui-btn--primary')).map(n=>n.text),['모둠 비밀번호로 들어가기']);
});
