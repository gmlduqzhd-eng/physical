// Test helper (round 176): renders the first screen and splits it into what a wide screen (PC·TV) and a narrow one
// (phone·upright tablet) show. Both variants are in the DOM; HomeDoors.css hides one of them with display:none.
import {existsSync,readFileSync,statSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import postcss from 'postcss';
import {createElement,type ReactElement,type ReactNode} from 'react';
import ts from 'typescript';
import {renderHtml,textOf} from './render-for-test';

// 머리글의 '앱 설치' 단추가 그릴 때 읽는 브라우저 기능이다. Node에는 없어 '아니요'라고 답하게 둔다.
(globalThis as {matchMedia?:unknown}).matchMedia??=()=>({matches:false,addEventListener(){},removeEventListener(){}});

/** 화면 틀(머리글의 음악 설정)까지 함께 그려야 하는 페이지용. 주소를 window.location에서 읽는 화면도 있어 함께 맞춘다. */
const setAddress=(path:string)=>void Object.defineProperty(globalThis,'location',{value:new URL(path,'http://localhost'),configurable:true,writable:true});
export async function renderPage(element:ReactElement,path='/'):Promise<string>{
 setAddress(path);
 const {BackgroundMusicProvider}=await import('../src/application/BackgroundMusicContext');
 return renderHtml(createElement(BackgroundMusicProvider,null,element),path);
}

/** One element of the rendered HTML, with the elements it sits in (outermost first). */
export interface HtmlNode{tag:string;attrs:Record<string,string>;classes:string[];parents:HtmlNode[];html:string;text:string}
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','source','track','wbr']);
/** React's static markup is well formed (it escapes '>' inside attributes), so a tag scan is enough to rebuild the tree. */
export function nodesOf(html:string):HtmlNode[]{
 const all:HtmlNode[]=[],open:{node:HtmlNode;from:number}[]=[];
 const close=(at:number)=>{const {node,from}=open.pop()!;node.html=html.slice(from,at);node.text=textOf(node.html);};
 for(const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)){
  const [whole,ending,tag,raw,selfClosed]=m;
  if(ending){if(open.at(-1)?.node.tag!==tag)throw Error(`unexpected </${tag}>`);close(m.index);continue;}
  const attrs=Object.fromEntries([...raw.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(a=>[a[1],textOf(a[2]??'')]));
  const node:HtmlNode={tag,attrs,classes:(attrs.class??'').split(' ').filter(Boolean),parents:open.map(o=>o.node),html:'',text:''};
  all.push(node);
  if(!selfClosed&&!VOID.has(tag))open.push({node,from:m.index+whole.length});
 }
 if(open.length)throw Error(`<${open.at(-1)!.node.tag}> is not closed`);
 return all;
}
/** 누르거나 Tab으로 갈 수 있는 것. */
export const isControl=(n:HtmlNode)=>n.tag==='a'?'href' in n.attrs:['button','summary','input','select','textarea'].includes(n.tag)||'tabindex' in n.attrs&&n.attrs.tabindex!=='-1';
/** 처음 화면 단추의 이름: 입구 카드는 큰 글씨(설명 줄 빼고), 나머지는 앞뒤 그림과 화살표를 뺀 글. */
export const nameOf=(n:HtmlNode,all:readonly HtmlNode[])=>(all.find(x=>x.tag==='strong'&&x.parents.includes(n))?.text??n.text).replace(/^[^\dA-Za-z가-힣]+/,'').replace(/\s*→$/,'').trim();
/** 화면에서 여는 주소들. */
export const linksOf=(nodes:readonly HtmlNode[])=>nodes.filter(n=>n.tag==='a'&&'href' in n.attrs).map(n=>n.attrs.href);

export type HomeVariant='wide'|'narrow';
export const HOME_VARIANTS=['wide','narrow'] as const;
const HIDDEN_CLASS:Record<HomeVariant,string>={wide:'home-narrow',narrow:'home-wide'};
/**
 * 그 폭에서 보이는 것만 남긴다: 다른 쪽 갈래와 닫힌 창(<dialog>)은 뺀다.
 * 접어 둔 것(<details>)은 빼지 않는다. 접어서 넣어도 처음 화면이 커지는 것은 같기 때문이다.
 */
export const shownIn=(nodes:readonly HtmlNode[],variant:HomeVariant)=>nodes.filter(n=>![n,...n.parents].some(x=>x.classes.includes(HIDDEN_CLASS[variant])||x.tag==='dialog'&&!('open' in x.attrs)||'hidden' in x.attrs));
/** 처음 화면(로그인하지 않은 사람이 처음 보는 모습). */
export async function homeNodes():Promise<HtmlNode[]>{
 const {UnifiedHomePage}=await import('../src/presentation/UnifiedHomePage');
 return nodesOf(await renderPage(createElement(UnifiedHomePage),'/'));
}

/** src/App.tsx에 적힌 주소와, 그 주소에서 처음 그리는 것(없는 주소를 받는 '*'는 뺀다). */
export const appRoutes=()=>[...readFileSync('src/App.tsx','utf8').matchAll(/<Route path="([^"]+)" element=\{(.+)\} \/>/g)].map(m=>({path:m[1],element:m[2]})).filter(r=>r.path!=='*');
/** 다른 주소로 넘기기만 하는 Route. */
export const isRedirect=(element:string)=>/^<(?:MovedTo|Navigate)\b/.test(element);

// ── 화면 크기마다 실제로 적용되는 모양 ─────────────────────
// 스타일 파일의 글자를 찾는 대신, 그 화면이 받는 스타일을 모두 읽어 어느 규칙이 이기는지(무게·순서·화면 조건) 계산한다.

/** 이 파일이 바로 이어 받는 파일들(순서대로). 형식만 가져오는 줄(import type)과 필요할 때 받는 import()는 뺀다. */
export function importsOf(file:string):string[]{
 return [...readFileSync(file,'utf8').matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'"();]*?\sfrom\s+)?['"](\.[^'"]+)['"]/gm)].map(([,from])=>{
  const base=join(dirname(file),from.split('?')[0]),next=[base,`${base}.ts`,`${base}.tsx`,base.replace(/\.js$/,'.ts')].find(p=>existsSync(p)&&statSync(p).isFile());
  if(!next)throw Error(`${file} → ${from}: 파일이 없다`);
  return next;
 });
}

export interface Screen{width:number;height:number}
type Compound={tag?:string;id?:string;classes:string[];attrs:{name:string;op?:string;value:string}[];pseudos:{name:string;of?:Complex[]}[]};
type Complex={parts:Compound[];links:string[];weight:number;layer:''|'before'|'after'};
interface CssRule{selectors:Complex[];media:string[];layered:boolean;decls:{prop:string;value:string;important:boolean}[]}

/** 괄호와 따옴표 바깥의 자리에서만 나눈다. */
const splitOut=(text:string,at:RegExp):string[]=>{const out=[''];let depth=0,quote='';for(const c of text){if(quote){if(c===quote)quote='';}else if(c==='"'||c==="'")quote=c;else if('(['.includes(c))depth++;else if(')]'.includes(c))depth--;if(!quote&&!depth&&at.test(c))out.push('');else out[out.length-1]+=c;}return out.map(x=>x.trim()).filter(Boolean);};
const heaviest=(list:readonly Complex[])=>Math.max(0,...list.map(c=>c.weight));
/** 여기서 읽지 못하는 고르개(형제·nth-child 등)는 맞지 않는 것으로 본다. */
function parseSelector(text:string):Complex|undefined{
 const parts:Compound[]=[],links:string[]=[];let weight=0,layer:Complex['layer']='',rest=text.trim(),link='';
 while(rest){
  const one:Compound={classes:[],attrs:[],pseudos:[]};let took=false;
  for(let m;(m=/^(?:(\*)|([a-zA-Z][\w-]*)|#([\w-]+)|\.((?:[\w-]|\\.)+)|\[([\w-]+)(?:([~^$*|]?=)("[^"]*"|'[^']*'|[^\]]+))?\s*\]|(::?)([\w-]+)(\()?)/.exec(rest));){
   if(took&&(m[1]||m[2]))break;
   took=true;rest=rest.slice(m[0].length);
   if(m[2]){one.tag=m[2].toLowerCase();weight+=1;}
   else if(m[3]){one.id=m[3];weight+=1e6;}
   else if(m[4]){one.classes.push(m[4].replaceAll('\\',''));weight+=1e3;}
   else if(m[5]){one.attrs.push({name:m[5],op:m[6],value:(m[7]??'').replace(/^["']|["']$/g,'')});weight+=1e3;}
   else if(m[9]){
    if(m[9]==='before'||m[9]==='after'){layer=m[9];weight+=1;continue;}
    if(m[8]==='::')return undefined;
    if(!m[10]){one.pseudos.push({name:m[9]});weight+=1e3;continue;}
    let depth=1,end=0;for(;depth;end++){if(end>=rest.length)return undefined;if(rest[end]==='(')depth++;if(rest[end]===')')depth--;}
    const of=splitOut(rest.slice(0,end-1),/,/).flatMap(x=>parseSelector(x)??[]);rest=rest.slice(end);
    if(!['is','where','not'].includes(m[9]))return undefined;
    one.pseudos.push({name:m[9],of});if(m[9]!=='where')weight+=heaviest(of);
   }
  }
  if(!took)return undefined;
  parts.push(one);if(parts.length>1)links.push(link);
  const next=/^\s*([>+~])\s*|^\s+/.exec(rest);if(!next){if(rest)return undefined;break;}
  link=next[1]??' ';rest=rest.slice(next[0].length);
 }
 return parts.length?{parts,links,weight,layer}:undefined;
}
const ATTR:Record<string,(have:string,want:string)=>boolean>={'=':(h,w)=>h===w,'~=':(h,w)=>h.split(' ').includes(w),'^=':(h,w)=>h.startsWith(w),'$=':(h,w)=>h.endsWith(w),'*=':(h,w)=>h.includes(w),'|=':(h,w)=>h===w||h.startsWith(`${w}-`)};
const fits=(c:Compound,n:HtmlNode,above:readonly HtmlNode[]):boolean=>(!c.tag||c.tag===n.tag)&&(!c.id||c.id===n.attrs.id)&&c.classes.every(x=>n.classes.includes(x))
 &&c.attrs.every(a=>a.name in n.attrs&&(!a.op||ATTR[a.op](n.attrs[a.name],a.value)))
 &&c.pseudos.every(p=>p.name==='root'?n.tag==='html':p.name==='not'?!p.of!.some(s=>matches(s,n,above)):p.of?p.of.some(s=>matches(s,n,above)):false);
function matches(s:Complex,n:HtmlNode,above:readonly HtmlNode[],at=s.parts.length-1):boolean{
 if(!fits(s.parts[at],n,above))return false;
 if(!at)return true;
 const link=s.links[at-1];
 if(link!==' '&&link!=='>')return false;
 for(let i=above.length-1;i>=(link==='>'?above.length-1:0)&&i>=0;i--)if(matches(s,above[i],above.slice(0,i),at-1))return true;
 return false;
}

/** 화면 조건(@media, <source media>)이 맞는지. 인쇄·움직임 줄이기·고대비처럼 따로 켜는 것은 켜지 않은 화면으로 본다. */
export const mediaMatches=(query:string,{width,height}:Screen):boolean=>splitOut(query,/,/).some(q=>q.replace(/^only\s+/,'').split(/\s+and\s+/).every(part=>{
 const m=/^\((min|max)-(width|height)\s*:\s*([\d.]+)px\)$/.exec(part);
 if(m){const size=m[2]==='width'?width:height;return m[1]==='min'?size>=Number(m[3]):size<=Number(m[3]);}
 const turned=/^\(orientation\s*:\s*(\w+)\)$/.exec(part);if(turned)return (width>height?'landscape':'portrait')===turned[1];
 if(part==='all'||part==='screen')return true;
 if(part==='print'||/^\((prefers-|forced-colors|hover|pointer|any-)/.test(part))return false;
 throw Error(`모르는 화면 조건: ${part}`);
}));
export function parseCss(text:string):CssRule[]{
 const rules:CssRule[]=[];
 postcss.parse(text).walkRules(rule=>{
  const media:string[]=[];let layered=false;
  for(let up=rule.parent;up&&up.type!=='root';up=up.parent as typeof up){
   if(up.type!=='atrule')return;
   const {name,params}=up as postcss.AtRule;
   if(name==='media')media.push(params);else if(name==='layer')layered=true;else if(name!=='supports')return;
  }
  const decls=rule.nodes.flatMap(d=>{
   if(d.type!=='decl')return [];
   const box=/^(margin|padding)(-block)?$/.exec(d.prop);if(!box)return [{prop:d.prop,value:d.value,important:!!d.important}];
   const v=splitOut(d.value,/\s/),four=box[2]?{top:v[0],bottom:v[1]??v[0]}:{top:v[0],right:v[1]??v[0],bottom:v[2]??v[0],left:v[3]??v[1]??v[0]};
   return Object.entries(four).map(([side,value])=>({prop:`${box[1]}-${side}`,value,important:!!d.important}));
  });
  rules.push({selectors:splitOut(rule.selector,/,/).flatMap(x=>parseSelector(x)??[]),media,layered,decls});
 });
 return rules;
}
/** 이 화면을 열었을 때 받는 스타일 파일(앱이 늘 받는 것 → 그 화면이 받는 것). */
export function cssFilesOf(page:string):string[]{
 const seen=new Set<string>(),css:string[]=[];
 const walk=(file:string)=>{if(seen.has(file))return;seen.add(file);if(file.endsWith('.css'))css.push(file);else if(/\.tsx?$/.test(file))importsOf(file).forEach(walk);};
 walk('src/main.tsx');walk(page);
 return css;
}
export const cssOf=(page:string):CssRule[]=>cssFilesOf(page).flatMap(f=>parseCss(readFileSync(f,'utf8')));
/** index.html의 <html>과 <body>. 화면은 이 안에 그려진다. */
const FRAME=(()=>{const tag=readFileSync('index.html','utf8').match(/<html[^>]*>/)![0],[html]=nodesOf(`${tag}</html>`),[body]=nodesOf('<body></body>'),[root]=nodesOf('<div id="root"></div>');return [html,body,root];})();
/** 한 조각의 모양 하나(display 등). at은 그 화면 크기에서 이기는 값, media는 이 값을 바꿀 수 있는 화면 조건들. */
export function styleOf(css:readonly CssRule[],node:HtmlNode,prop:string,layer:Complex['layer']='',dark=false):{at:(screen:Screen)=>string|undefined;media:string[]}{
 const above=[...FRAME,...node.parents].map(n=>dark&&n.tag==='html'?{...n,classes:['dark-theme','dark']}:n);
 const found=css.flatMap(r=>{const d=r.decls.filter(x=>x.prop===prop).at(-1);if(!d)return [];const weight=Math.max(-1,...r.selectors.filter(s=>s.layer===layer&&matches(s,node,above)).map(s=>s.weight));return weight<0?[]:[{...d,media:r.media,rank:[Number(d.important),Number(!r.layered),weight]}];});
 return {media:found.flatMap(f=>f.media),at:screen=>{
  // 무게가 같으면 뒤에 적힌 것이 이긴다.
  let best:typeof found[number]|undefined;
  for(const f of found)if(f.media.every(q=>mediaMatches(q,screen))&&(f.rank.map((x,i)=>x-(best?.rank[i]??0)).find(d=>d!==0)??0)>=0)best=f;
  return best?.value;
 }};
}
/** 그 화면 크기에서 눈에 보이는 것만 남긴다(닫힌 창과 hidden도 뺀다). media는 보이고 숨는 것을 가르는 화면 조건들. */
export function visibleIn(css:readonly CssRule[],nodes:readonly HtmlNode[]):{at:(screen:Screen)=>HtmlNode[];media:string[]}{
 const styles=new Map(nodes.map(n=>[n,styleOf(css,n,'display')]));
 return {media:[...new Set([...styles.values()].flatMap(s=>s.media))],at:screen=>{
  const gone=new Set(nodes.filter(n=>'hidden' in n.attrs||n.tag==='dialog'&&!('open' in n.attrs)||styles.get(n)!.at(screen)==='none'));
  return nodes.filter(n=>![n,...n.parents].some(x=>gone.has(x)));
 }};
}
/**
 * 조건에 적힌 숫자마다 바로 앞뒤의 크기까지 모두 짝지은 화면들. 규칙 사이에 틈(900px와 901px 사이의 900.5px 등)이 있으면 여기서 걸린다.
 * 화면을 확대·축소하면 폭이 소수가 되고, 브라우저는 1/64px(약 0.016px) 단위로 잰다. 그래서 0.02px 앞뒤까지 본다.
 */
export function screensAround(media:readonly string[]):Screen[]{
 const sizes=(side:string)=>[...new Set([1,360,5000,...media.flatMap(q=>[...q.matchAll(new RegExp(`(?:min|max)-${side}\\s*:\\s*([\\d.]+)px`,'g'))].flatMap(m=>[-1,-.5,-.02,0,.02,.5,1].map(d=>Number((Number(m[1])+d).toFixed(2)))))])];
 return sizes('width').flatMap(width=>sizes('height').map(height=>({width,height})));
}

// ── 화면을 연 뒤의 모습 ─────────────────────────────────

type Element={type:unknown;props:Record<string,unknown>&{children?:ReactNode}};
type Hook=(...a:never[])=>unknown;
/**
 * 화면 파일의 조각 하나를 실제로 열어, 처음 그린 뒤에 바뀌는 모습(로그인 확인이 끝난 뒤, 단추를 누른 뒤)까지 본다.
 * 이 조각의 기억칸과 효과만 여기서 돌리고, 안쪽 조각은 모두 진짜 React가 그린다. parts: 서버에 묻는 파일을 대신할 것(파일 이름 → 내보내는 것).
 * props: 이 조각에 넘길 값.
 */
export async function openPart(file:string,name:string,{path='/',state=null,parts={},globals={},props={}}:{path?:string;state?:unknown;parts?:Record<string,object>;globals?:Record<string,unknown>;props?:object}={}){
 setAddress(path);
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,mods=new Map<string,Record<string,unknown>>();
 for(const [,n] of code.matchAll(/require\("([^"]+)"\)/g))if(!mods.has(n))mods.set(n,(parts[n.split('/').at(-1)!]??(n.startsWith('.')?n.endsWith('.css')?{}:await import(pathToFileURL(resolve(dirname(file),n)).href):await import(n))) as Record<string,unknown>);
 const cells:unknown[]=[];let on=false,cursor=0,dirty=true,waiting:(()=>void)[]=[];
 const cell=<T,>(make:()=>T):[unknown[],number]=>{const i=cursor++;if(!(i in cells))cells[i]=make();return [cells,i];};
 const effect=(run:()=>unknown,deps?:unknown[])=>{const [c,i]=cell(()=>({} as {deps?:unknown[];off?:unknown})),slot=c[i] as {deps?:unknown[];off?:unknown};if(slot.deps&&deps&&deps.length===slot.deps.length&&deps.every((x,k)=>Object.is(x,slot.deps![k])))return;slot.deps=deps??undefined;waiting.push(()=>{if(typeof slot.off==='function')slot.off();slot.off=run();});};
 const hooks:Record<string,Hook>={
  useState:(init:unknown)=>{const [c,i]=cell(()=>typeof init==='function'?init():init);return [c[i],(n:unknown)=>{const v=typeof n==='function'?n(c[i]):n;if(!Object.is(v,c[i])){c[i]=v;dirty=true;}}];},
  useRef:(current:unknown)=>{const [c,i]=cell(()=>({current}));return c[i];},useMemo:(make:()=>unknown)=>make(),useCallback:(fn:unknown)=>fn,useEffect:effect,useLayoutEffect:effect,
  useLocation:()=>{const u=new URL(path,'http://localhost');return {pathname:u.pathname,search:u.search,hash:u.hash,state,key:'default'};},useNavigate:()=>()=>{},useSearchParams:()=>[new URL(path,'http://localhost').searchParams,(next:URLSearchParams)=>{const query=next.toString();path=path.split('?')[0]+(query&&'?'+query);setAddress(path);dirty=true;}],
 };
 const lent=(real:Record<string,unknown>)=>({...real,...Object.fromEntries(Object.entries(hooks).filter(([k])=>k in real).map(([k,f])=>[k,(...a:never[])=>(on?f:real[k] as Hook)(...a)]))});
 for(const n of ['react','react-router-dom'])if(mods.has(n)){const m=lent(mods.get(n)!);mods.set(n,{...m,default:m});}
 const exports:Record<string,(props:object)=>ReactElement>={};
 vm.compileFunction(code,['exports','require',...Object.keys(globals)],{filename:file})(exports,(n:string)=>mods.get(n),...Object.values(globals));
 let tree:ReactElement;
 const settle=async()=>{for(let quiet=0,n=0;quiet<3;n++){if(n>200)throw Error('끝없이 다시 그린다');if(dirty){dirty=false;quiet=0;cursor=0;waiting=[];on=true;try{tree=exports[name]({...props,children:createElement('p',{'data-inside':''},'안쪽 화면')});}finally{on=false;}for(const run of waiting)run();}else quiet++;await new Promise(done=>setTimeout(done,0));}};
 await settle();
 const inTree=(n:unknown):Element[]=>Array.isArray(n)?n.flatMap(inTree):n&&typeof n==='object'&&'props' in n?[n as Element,...inTree((n as Element).props.children)]:[];
 return {
  /** 지금 모습. */
  page:async()=>nodesOf(await renderPage(tree,path)),
  /** 이 조각이 직접 그린 것들(안쪽 조각이 그리는 것은 빼고). */
  parts:()=>inTree(tree),
  /** 누른 뒤 다시 그릴 때까지 기다린다. */
  press:async(which:(e:Element)=>boolean)=>{const found=inTree(tree).filter(which);if(found.length!==1)throw Error(`누를 것이 ${found.length}개다`);setAddress(path);(found[0].props.onClick as (e:object)=>void)({preventDefault(){}});await settle();},
  /** 고르기·적기처럼 누르기가 아닌 일을 하고, 다시 그릴 때까지 기다린다. */
  act:async(run:(all:Element[])=>void)=>{setAddress(path);run(inTree(tree));await settle();},
  /** 지금 주소. 조건을 고르면 ?값이 바뀐다. */
  address:()=>path,
 };
}
