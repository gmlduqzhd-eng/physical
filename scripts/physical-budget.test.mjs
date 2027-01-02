import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditBuild, MAX_BUILD_BYTES, retired } from './physical-build.mjs';
import { decision } from './physical-ignore.mjs';
import { getRecords, startOfToday, summarize } from './physical-storage.mjs';

const now = Date.parse('2026-12-27T22:00:00+09:00');
const env = {VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_PREVIOUS_SHA: '1'.repeat(40)};
const records = n => Array.from({length:n}, (_,i) => ({
  id:i+1, sha:String(i), creator:{login:'vercel[bot]'}, environment:'Production', created_at:new Date(now-i).toISOString()
}));
const read = (subject, paths = ['src/App.tsx']) => (op,...args) => {
  if (op === 'log') return subject;
  assert.equal(op,'diff');
  assert.ok(args.includes(env.VERCEL_GIT_PREVIOUS_SHA));
  return paths.join('\0');
};

test('only main deploys, preview and unrelated changes do not use build space', async () => {
  const config = JSON.parse(readFileSync('vercel.json','utf8'));
  assert.deepEqual(config.git.deploymentEnabled, {'**':false, main:true});
  assert.equal(config.ignoreCommand, 'node scripts/physical-ignore.mjs');
  for (const rule of config.rewrites) assert.ok(!new RegExp('^'+rule.source.replace(/:\w+/g,'[^/]+')+'$').test('/media/intro.mp4'), rule.source);
  for (const path of retired) assert.ok(readFileSync('.vercelignore','utf8').split(/\r?\n/).includes('public/'+path));
  assert.ok(await decision({...env,VERCEL_ENV:'preview'},read('[release] test')));
  assert.ok(await decision({...env,VERCEL_GIT_COMMIT_REF:'user/work'},read('fix')));
  assert.ok(await decision(env,read('docs',['docs/guide.md','scripts/foo.test.ts'])));
  assert.ok(await decision(env,read('noop',[])));
  for(const file of ['api/health.ts','src/App.tsx','public/sw.js','docs/licenses/file','scripts/prepare-vision.mjs']) {
    assert.equal(await decision(env,read('mixed',['README.md',file]),async()=>[],now),null);
  }
});

test('batching, KST limit, emergency release and current SHA',async()=>{
  const history = async()=>records(3);
  assert.ok(await decision(env,read('[batch] staging')));
  assert.equal(await decision(env,read('[release] hotfix'),history,now),null);
  assert.ok(await decision(env,read('next'),history,now));
  assert.equal(await decision({...env,VERCEL_GIT_COMMIT_SHA:'2'},read('current'),history,now),null);
  assert.equal(await decision(env,read('next'),history,now+7200000),null);
  assert.equal(startOfToday(now),Date.parse('2026-12-26T15:00Z'));
});

test('deployment estimate follows pages, removes duplicates, counts previews but not for production cap',async()=>{
  const data = records(153);
  data[10].environment = 'Preview';
  const req = async url => ({ok:true,json:async()=>url.searchParams.get('page')==='1'?data.slice(0,100):data.slice(100)});
  const result = await getRecords(now,{request:req});
  assert.equal(summarize(result.slice(0,152),now).review,false);
  assert.equal(summarize(result,now).review,true);
  const summary=summarize([...result,result[0],{...result[0],id:400,created_at:'2026-12-15T04:00Z'}],now);
  assert.equal(summary.count,153);
  assert.equal(summary.today,152);
  await assert.rejects(getRecords(now,{request:async()=>({ok:false,status:403})}),/403/);
});

test('fail builds with missing cached assets, hidden media or excess bytes',t=>{
  const dir=mkdtempSync(join(tmpdir(),'physical-budget-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  mkdirSync(join(dir,'vision'));
  mkdirSync(join(dir,'media'));
  for(const f of ['index.html','sw.js','vision/pose_landmarker_lite.task','vision/vision_wasm_internal.wasm','vision/vision_wasm_internal.js'])
    writeFileSync(join(dir,f),'ok');
  for(const f of ['sw-precache.json','sw-plays.json','sw-all.json'])writeFileSync(join(dir,f),'["/index.html"]');
  assert.deepEqual(auditBuild(dir).issues,[]);
  const big=join(dir,'index.html');
  truncateSync(big,MAX_BUILD_BYTES-auditBuild(dir).bytes+2);
  assert.deepEqual(auditBuild(dir).issues,[]);
  truncateSync(big,MAX_BUILD_BYTES+1);
  assert.equal(auditBuild(dir).issues.length,1);
  for (const file of retired) writeFileSync(join(dir,file),'video');
  writeFileSync(join(dir,'sw-all.json'),'["/missing.js"]');
  assert.equal(auditBuild(dir).issues.length,3);
});
