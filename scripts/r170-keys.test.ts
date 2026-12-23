import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {softDisabled} from '../src/presentation/softDisabled';

const read=(p:string)=>readFileSync(p,'utf8');

test('softDisabled ignores the press but never sets disabled, so the button keeps the keyboard position',()=>{
 let n=0;
 const off=softDisabled(true,()=>{n++;});
 assert.equal(off['aria-disabled'],true);assert.equal('disabled' in off,false);
 off.onClick();assert.equal(n,0);
 const on=softDisabled(false,()=>{n++;});
 assert.equal(on['aria-disabled'],undefined);
 on.onClick();assert.equal(n,1);
});

test('buttons that switch themselves off when pressed use softDisabled',()=>{
 const tools=read('src/presentation/ClassTools.tsx'),screen=read('src/presentation/ClassScreenPage.tsx'),sports=read('src/presentation/SportsClassroom.tsx');
 assert.match(tools,/softDisabled\(rolling,[^\n]*주사위 굴리기/);
 assert.match(tools,/softDisabled\(!running,\(\)=>setRunning\(false\)\)\}>멈춤/);
 assert.match(tools,/softDisabled\(running\|\|!clock\.ms,reset\)\}>처음으로/);
 assert.match(screen,/softDisabled\(fresh,\(\)=>choose\(total\/60\)\)\}>처음으로/);
 assert.match(screen,/softDisabled\(scores\[i\]===0/);
 assert.match(sports,/softDisabled\(running,[^\n]*출발!/);
 // 꺼진 모습은 disabled와 같다.
 for(const css of ['SimpleFlow.css','PlayExperiences.css'])assert.match(read(`src/presentation/${css}`),/button:is\(:disabled,\[aria-disabled=true\]\)\{opacity/);
});

test('the router shell moves focus only for in-app route changes, without scrolling, and only when focus was lost',()=>{
 const app=read('src/App.tsx'),keeper=read('src/presentation/components/FocusKeeper.tsx');
 assert.ok(app.indexOf('<BrowserRouter>')<app.indexOf('<FocusKeeper />')&&app.indexOf('<FocusKeeper />')<app.indexOf('<Routes>'));
 assert.match(keeper,/before\.pathname===pathname&&before\.search===search\)\|\|hash\|\|navigator\.userActivation\?\.hasBeenActive===false\)return;/);
 assert.match(keeper,/if\(!focusLost\(\)\)\{placed=true;return;\}/);
 assert.doesNotMatch(keeper,/\.focus\(\)|scrollTo|scrollIntoView/);
});

test('forced-colors rules live in one stylesheet, only inside the media query, with system colours',()=>{
 const css=read('src/presentation/ForcedColors.css').replace(/\/\*[\s\S]*?\*\//g,'').trim();
 assert.ok(css.startsWith('@media (forced-colors:active){')&&css.endsWith('}'));
 let depth=0;[...css].forEach((c,i)=>{if(c==='{')depth++;if(c==='}'){depth--;if(!depth)assert.equal(i,css.length-1,'nothing outside the media query');}});
 for(const state of ['aria-pressed=true','aria-selected=true','aria-checked=true','aria-current'])assert.ok(css.includes(state),state);
 for(const bar of ['.expression-time-bar','.mq-time-bar','.pc-timebar','.fun-timebar','.low-time','.sig-hp'])assert.ok(css.includes(bar),bar);
 assert.match(css,/\.stamp-picture\{forced-color-adjust:none/);
 assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b/i);
 assert.match(read('src/main.tsx'),/import '\.\/presentation\/ForcedColors\.css'/);
});
