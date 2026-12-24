// Read-only checks. No teacher credentials, student records or model calls.
// 주소는 시험할 때만 환경 변수로 바꾼다(scripts/r174-studio.test.ts가 내 컴퓨터 서버로 돌려 본다).
const main=process.env.HEALTH_MAIN_ORIGIN||'https://physical-pi.vercel.app';
const studio=process.env.HEALTH_STUDIO_ORIGIN||'https://physical-teacher-studio.vercel.app';
const STUDIO_OLD_DAYS=30;
const get=url=>fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
const isShell=html=>html.includes('<html')&&html.includes('id="root"');
const page=async url=>{const r=await get(url);return {ok:r.status===200&&isShell(await r.text()),status:r.status};};
const api=async url=>{const r=await get(url);const json=(r.headers.get('content-type')??'').includes('json')?await r.json():null;return {ok:r.status===200&&json?.ok===true,status:r.status};};
// 첫 화면 HTML만 오고 앱 파일이 없으면 흰 화면이 된다. HTML이 부르는 앱 파일이 정말 자바스크립트로 오는지 본다.
const app=async origin=>{
 const r=await get(origin+'/');const html=await r.text();
 if(r.status!==200||!isShell(html))return {ok:false,status:r.status};
 const src=html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
 if(!src)return {ok:false,status:r.status};
 const file=await get(new URL(src,origin+'/'));await file.body?.cancel();
 return {ok:file.status===200&&(file.headers.get('content-type')??'').includes('javascript'),status:file.status};
};
const targets = [
 ['main',()=>app(main)],
 // 안쪽 주소로 바로 들어와도(QR·즐겨찾기·새로고침) 앱이 열려야 한다(vercel.json rewrites).
 ...['/join','/board','/play/sig-boss-raid'].map(path=>['main '+path,()=>page(main+path)]),
 ['classroom API',()=>api(main+'/api/health')],
 ['teacher studio',()=>app(studio)],
 ['teacher API',()=>api(studio+'/api/studio?action=health')],
];
const report=await Promise.all(targets.map(async([name,check])=>{
 const started=Date.now();
 try{const {ok,status}=await check();return {name,ok,status,ms:Date.now()-started};}
 catch{return {name,ok:false,ms:Date.now()-started};}
}));
// 수업 준비실은 따로 배포한다. 언제 만든 것인지 보여 주되, 오래됐다고 실패로 치지는 않는다.
const studioBuild=await (async()=>{
 try{
  const r=await get(studio+'/version.json');
  const data=r.status===200&&(r.headers.get('content-type')??'').includes('json')?await r.json():null;
  const built=Date.parse(data?.builtAt);
  if(!Number.isFinite(built))return {warning:'수업 준비실에 버전 정보가 없어요. 예전에 만든 것이니 다시 배포해 주세요.'};
  const ageDays=Math.max(0,Math.floor((Date.now()-built)/86400000));
  return {builtAt:new Date(built).toISOString(),commit:/^[0-9a-f]{7,40}$/.test(data.commit)?data.commit:null,ageDays,...(ageDays>STUDIO_OLD_DAYS?{warning:`수업 준비실을 ${ageDays}일 전에 배포했어요. 그 뒤 고친 내용이 있으면 다시 배포해 주세요.`}:{})};
 }catch{return {warning:'수업 준비실 버전을 읽지 못했어요.'};}
})();
console.log(JSON.stringify({checkedAt:new Date().toISOString(),checks:report,studioBuild},null,2));
if(studioBuild.warning&&process.env.GITHUB_ACTIONS)console.log('::warning::'+studioBuild.warning);
if(report.some(r=>!r.ok))process.exitCode=1;
